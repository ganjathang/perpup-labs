// The fixture is reset in a fresh test process for every sample.
thread_local! {
    static KEY_INDEX: std::cell::Cell<u8> = const { std::cell::Cell::new(0) };
    static LAST: std::cell::Cell<Option<(u64, usize, u64)>> = const { std::cell::Cell::new(None) };
}
fn fixture_key() -> Keypair {
    let index = KEY_INDEX.with(|i| {
        i.set(i.get().checked_add(1).unwrap());
        i.get()
    });
    Keypair::new_from_array([index; 32])
}
fn report(name: &str) {
    let (cu, bytes, fee) = LAST.with(|m| m.take().unwrap());
    assert!(cu > 0 && bytes <= 1232);
    println!("LABS {name} {cu} {bytes} {fee}");
}
