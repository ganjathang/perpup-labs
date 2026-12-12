// Adapted from Percolator Lean boring_tests.rs at 8b17ebc6 (Apache-2.0).
// The migration moves flat collateral to a second portfolio on the same DEX.
#[test]
fn labs_positions() {
    let dir = std::env::var("LABS_ELFS").unwrap();
    let mut e = BoringEnv::new(&std::fs::read(std::path::Path::new(&dir).join("core.so")).unwrap());
    let market = e.create_market(100 * POS_SCALE, 10, 1000, 500, 100, 0, 400);
    let funded = 200 * POS_SCALE;
    let a = e.create_trader(funded, funded);
    let b = e.create_trader(funded, funded);
    let mut ratios = Vec::new();
    for (name, mode, size, remaining) in [
        ("open", 0, 1, 1),
        ("increase", 0, 2, 3),
        ("partialExit", 1, 1, 2),
        ("fullExit", 1, 2, 0),
    ] {
        e.trade(market, &a, &b, mode, size * POS_SCALE);
        report(name);
        let oi = e.oi_long(market);
        assert_eq!(oi, remaining * POS_SCALE);
        let collateral = e.capital(&a) + e.capital(&b);
        assert_eq!(collateral, 2 * funded);
        ratios.push(oi * 100 * 10000 / collateral);
    }
    let dest = create_prog_acc(&mut e.svm, &e.prog_id, PFL_SIZE);
    let init = ix_init_portfolio(e.prog_id, e.dex, dest, a.kp.pubkey());
    send_ok(&mut e.svm, init, &e.payer, &[&e.payer, &a.kp]);
    report("initDestination");
    e.withdraw(&a, funded);
    report("withdrawSource");
    assert_eq!(e.capital(&a), 0);
    assert_eq!(e.spl(&a), funded);
    let dest_trader = Trader { pfl: dest, ..a };
    e.deposit(&dest_trader, funded);
    report("depositDestination");
    assert_eq!(e.capital(&dest_trader), funded);
    assert_eq!(e.spl(&dest_trader), 0);
    assert_eq!(e.capital(&b), funded);
    println!("CAPITAL {:?}", ratios);
}
