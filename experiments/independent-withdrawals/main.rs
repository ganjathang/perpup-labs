// SPL helpers adapted from percolator-lean 8b17ebc6 (Apache-2.0).
use litesvm::LiteSVM;
use sha2::{Digest, Sha256};
use solana_account::Account;
use solana_address::Address;
use solana_instruction::{AccountMeta, Instruction};
use solana_keypair::Keypair;
use solana_message::Message;
use solana_signer::Signer;
use solana_transaction::Transaction;

const TOKEN_PROGRAM_ID: Address =
    Address::from_str_const("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
fn make_spl_mint(decimals: u8, supply: u64, mint_auth: &Address) -> Vec<u8> {
    let mut data = vec![0u8; 82];
    data[0..4].copy_from_slice(&1u32.to_le_bytes());
    data[4..36].copy_from_slice(mint_auth.as_ref());
    data[36..44].copy_from_slice(&supply.to_le_bytes());
    data[44] = decimals;
    data[45] = 1;
    data
}

fn make_spl_token_account(mint: &Address, owner: &Address, amount: u64) -> Vec<u8> {
    let mut data = vec![0u8; 165];
    data[0..32].copy_from_slice(mint.as_ref());
    data[32..64].copy_from_slice(owner.as_ref());
    data[64..72].copy_from_slice(&amount.to_le_bytes());
    data[108] = 1; // Initialized
    data
}

fn token_amount(svm: &LiteSVM, acc: &Address) -> u64 {
    let a = svm.get_account(acc).expect("token acc missing");
    u64::from_le_bytes(a.data[64..72].try_into().unwrap())
}

fn read_u64(svm: &LiteSVM, acc: &Address, off: usize) -> u64 {
    let a = svm.get_account(acc).expect("acc missing");
    u64::from_le_bytes(a.data[off..off + 8].try_into().unwrap())
}

fn create_tok_acc_prog(
    svm: &mut LiteSVM,
    tok_prog: Address,
    mint: &Address,
    owner: &Address,
    amount: u64,
) -> Address {
    let addr = Keypair::new().pubkey();
    svm.set_account(
        addr,
        Account {
            lamports: 10_000_000,
            data: make_spl_token_account(mint, owner, amount),
            owner: tok_prog,
            executable: false,
            rent_epoch: 0,
        },
    )
    .unwrap();
    addr
}

fn create_tok_acc(svm: &mut LiteSVM, mint: &Address, owner: &Address, amount: u64) -> Address {
    create_tok_acc_prog(svm, TOKEN_PROGRAM_ID, mint, owner, amount)
}

fn verified(bytes: &[u8], hash: &str) -> Vec<u8> {
    assert_eq!(
        format!("{:x}", Sha256::digest(bytes)),
        hash,
        "fixture digest mismatch"
    );
    bytes.to_vec()
}
fn main() {
    let mut svm = LiteSVM::new();
    let program = Address::from_str_const("5vvcCmLVkTcgM8PK3njF3tH5pMHJXKNMNa3MBkZe81vu");
    let elf = verified(
        include_bytes!("../../fixtures/launch.so"),
        "3e4fe1b817401ea85d16215a31068a495d7e5d007e15e0600236cdc5e74da19d",
    );
    svm.add_program(program, &elf).unwrap();
    let launch = Address::new_unique();
    let (authority, bump) = Address::find_program_address(&[b"lnch", launch.as_ref()], &program);
    let mint = Address::new_unique();
    let put = |svm: &mut LiteSVM, key, owner, data| {
        svm.set_account(
            key,
            Account {
                owner,
                data,
                lamports: 10_000_000,
                executable: false,
                rent_epoch: 0,
            },
        )
        .unwrap();
    };
    put(
        &mut svm,
        mint,
        TOKEN_PROGRAM_ID,
        make_spl_mint(6, 2500, &authority),
    );
    let custody = create_tok_acc(&mut svm, &mint, &authority, 500);
    let vp = Address::from_str_const("EiFGnvo41yT4fY1oJt5pipsJAPaojta3ZVNQWPc42RuA");
    svm.add_program(
        vp,
        &verified(
            include_bytes!("../../fixtures/vault.so"),
            "152fb503ac88dfe21622cb7d5a9c0dc3386f7edbf1c29f9136a716efb7073320",
        ),
    )
    .unwrap();
    let vault = Address::new_unique();
    let shared = Address::new_unique();
    let mut v = vec![0; 432];
    v[..4].copy_from_slice(b"PVLT");
    v[152..160].copy_from_slice(&3500u64.to_le_bytes());
    v[296..328].copy_from_slice(authority.as_ref());
    put(&mut svm, vault, vp, v);
    let mut receipt = vec![0; 152];
    receipt[..4].copy_from_slice(b"PVLR");
    receipt[8..40].copy_from_slice(vault.as_ref());
    receipt[40..72].copy_from_slice(authority.as_ref());
    receipt[72..80].copy_from_slice(&2500u64.to_le_bytes());
    put(&mut svm, shared, vp, receipt);
    let mut h = vec![0; 400];
    h[136..168].copy_from_slice(vault.as_ref());
    h[168..200].copy_from_slice(shared.as_ref());
    h[..3].copy_from_slice(&[5, bump, 1]);
    h[8..40].copy_from_slice(mint.as_ref());
    h[368..].copy_from_slice(custody.as_ref());
    put(&mut svm, launch, program, h);
    let owners = [Keypair::new(), Keypair::new()];
    let records = [Address::new_unique(), Address::new_unique()];
    let tokens = owners
        .each_ref()
        .map(|o| create_tok_acc(&mut svm, &mint, &o.pubkey(), 1000));
    let ix = |i: usize, j: usize, op: u8, amount: u64, rev: u64| {
        let accounts = vec![
            AccountMeta::new(launch, false),
            AccountMeta::new_readonly(owners[i].pubkey(), true),
            AccountMeta::new_readonly(authority, false),
            AccountMeta::new_readonly(mint, false),
            AccountMeta::new(tokens[i], false),
            AccountMeta::new_readonly(TOKEN_PROGRAM_ID, false),
            AccountMeta::new(custody, false),
            AccountMeta::new(records[j], false),
            AccountMeta::new_readonly(vp, false),
            AccountMeta::new(vault, false),
            AccountMeta::new(shared, false),
        ];
        let data = [
            vec![op],
            amount.to_le_bytes().to_vec(),
            rev.to_le_bytes().to_vec(),
        ]
        .concat();
        Instruction {
            program_id: program,
            accounts,
            data,
        }
    };

    for i in 0..2 {
        svm.airdrop(&owners[i].pubkey(), 1_000_000_000).unwrap();
        put(&mut svm, records[i], program, vec![0; 104]);
    }
    let send = |svm: &mut LiteSVM, i: usize, ops: &[Instruction], ok: bool| {
        svm.expire_blockhash();
        let signer = &owners[i];
        let tx = Transaction::new(
            &[signer],
            Message::new(ops, Some(&signer.pubkey())),
            svm.latest_blockhash(),
        );
        let result = svm.send_transaction(tx);
        assert_eq!(result.is_ok(), ok, "{result:?}");
    };
    let state = |svm: &LiteSVM, expected: [u64; 8]| {
        let [a, b] = records.map(|key| read_u64(svm, &key, 72));
        let [x, y] = tokens.map(|key| token_amount(svm, &key));
        let measured = [
            a,
            b,
            read_u64(svm, &shared, 88),
            read_u64(svm, &vault, 424),
            token_amount(svm, &custody),
            x,
            y,
            read_u64(svm, &records[0], 80),
        ];
        assert_eq!(measured, expected);
        assert_eq!(measured[2], a + b);
        assert_eq!(measured[3], a + b);
        assert_eq!(measured[4] + x + y, 2500);
        measured
    };
    let start = state(&svm, [0, 0, 0, 0, 500, 1000, 1000, 0]);
    send(&mut svm, 0, &[ix(0, 0, 17, 25, 0)], true);
    let first = state(&svm, [25, 0, 25, 25, 525, 975, 1000, 1]);
    send(&mut svm, 1, &[ix(1, 1, 17, 40, 0)], true);
    let both = state(&svm, [25, 40, 65, 65, 565, 975, 960, 1]);
    let bob = svm.get_account(&records[1]).unwrap().data;
    // A wallet cannot cancel a different wallet's order.
    send(&mut svm, 0, &[ix(0, 1, 18, 25, 1)], false);
    state(&svm, both);
    assert_eq!(svm.get_account(&records[1]).unwrap().data, bob);
    send(&mut svm, 0, &[ix(0, 0, 18, 25, 1)], true);
    let last = state(&svm, [0, 40, 40, 40, 540, 1000, 960, 2]);
    assert_eq!(svm.get_account(&records[1]).unwrap().data, bob);
    println!("[{start:?},{first:?},{both:?},{last:?}]");
}
