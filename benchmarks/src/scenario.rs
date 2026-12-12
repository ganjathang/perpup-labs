// Adapted from percolator-lean 8b17ebc6, test_vault_fresh_receipt_signer (Apache-2.0).
// Only synthetic accounts in LiteSVM. No RPC client or wallet file.
#[test]
fn labs_benchmark() {
    let elf = |name| {
        std::fs::read(std::path::Path::new(&std::env::var("LABS_ELFS").unwrap()).join(name))
            .unwrap()
    };
    let mut e = BoringEnv::new(&elf("core.so"));
    let vp = crate::fixture_key().pubkey();
    let amm = crate::fixture_key().pubkey();
    e.svm.add_program(vp, &elf("vault.so")).unwrap();
    e.svm.add_program(amm, &elf("matcher.so")).unwrap();
    let market = e.create_market(100 * POS_SCALE, 10, 1000, 500, 100, 0, 400);
    report("market");
    let id = read_u64(&e.svm, &market, MKT_MARKET_ID);
    let account = create_prog_acc_kp(&mut e.svm, &vp, PV_SIZE);
    let v = account.pubkey();
    let (auth, bump) = Address::find_program_address(&[b"pvlt", v.as_ref()], &vp);
    let pfl = create_prog_acc(&mut e.svm, &e.prog_id, PFL_SIZE);
    let fee = create_tok_acc(&mut e.svm, &e.mint, &auth, 0);
    send_ok(
        &mut e.svm,
        ix_init_pv_vault(
            vp,
            v,
            e.payer.pubkey(),
            e.dex,
            pfl,
            auth,
            fee,
            e.prog_id,
            amm,
            bump,
            0,
            0,
            POS_SCALE,
            &[id],
        ),
        &e.payer,
        &[&e.payer, &account],
    );
    report("vault");
    let lp = e.create_trader(20 * POS_SCALE, 0);
    let owner = lp.kp.pubkey();
    let receipt = create_prog_acc_kp(&mut e.svm, &vp, PV_REC_SIZE);
    let r = receipt.pubkey();
    let deposit = |amount| {
        ix_deposit_pv(
            vp,
            v,
            r,
            owner,
            lp.tok,
            e.dex,
            pfl,
            e.mint,
            e.dex_vault,
            TOKEN_PROGRAM_ID,
            e.prog_id,
            amount,
        )
    };
    let signers = [&e.payer, &lp.kp];
    send_ok(
        &mut e.svm,
        with_fresh_pv_receipt(deposit(5 * POS_SCALE)),
        &e.payer,
        &[&e.payer, &lp.kp, &receipt],
    );
    report("depositFirst");
    let shares = read_u64(&e.svm, &r, 72);
    assert!(shares > 0);
    send_ok(&mut e.svm, deposit(2 * POS_SCALE), &e.payer, &signers);
    report("depositAgain");
    assert_eq!(read_u64(&e.svm, &r, 72), shares + 2 * POS_SCALE);
    assert_eq!(token_amount(&e.svm, &lp.tok), 13 * POS_SCALE);
    let request = || ix_request_withdraw_pv(vp, v, r, owner, pfl, e.prog_id, POS_SCALE, &[]);
    send_ok(&mut e.svm, request(), &e.payer, &signers);
    report("request");
    assert_eq!(read_u64(&e.svm, &v, 296), POS_SCALE);
    assert_eq!(read_u64(&e.svm, &r, 88), POS_SCALE);
    send_ok(
        &mut e.svm,
        ix_cancel_withdraw_pv(vp, v, r, owner),
        &e.payer,
        &signers,
    );
    report("cancel");
    assert_eq!(read_u64(&e.svm, &v, 296), 0);
    assert_eq!(read_u64(&e.svm, &r, 88), 0);
    send_ok(&mut e.svm, request(), &e.payer, &signers);
    send_ok(
        &mut e.svm,
        ix_withdraw_pv(
            vp,
            v,
            r,
            owner,
            lp.tok,
            e.dex,
            pfl,
            auth,
            e.mint,
            e.dex_vault,
            TOKEN_PROGRAM_ID,
            e.prog_id,
            POS_SCALE,
        ),
        &e.payer,
        &signers,
    );
    report("withdraw");
    assert_eq!(token_amount(&e.svm, &lp.tok), 14 * POS_SCALE);
    assert_eq!(read_u64(&e.svm, &r, 72), shares + POS_SCALE);
    assert_eq!(read_u64(&e.svm, &v, 296), 0);
    assert_eq!(read_u64(&e.svm, &r, 88), 0);
}
