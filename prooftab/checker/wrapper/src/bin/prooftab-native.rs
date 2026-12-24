//! The same check as in the browser, as a native program: prooftab-native <file> <ranges> [name to print...]
//! Ranges are "all", "" for fingerprints only, or positions such as "3-17,20". The report goes to stdout.

const STACK_BYTES: usize = 32 * 1024 * 1024;

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let bytes = std::fs::read(&args[0]).expect("read file");
    let work = move || nanoda_browser::chunk::check_chunk(bytes, &args[1], &args[2..].join("\n"), |_, _, _, _| {});
    let result = std::thread::Builder::new().stack_size(STACK_BYTES).spawn(work).expect("thread").join();
    match result {
        Ok(Ok(report)) => println!("{report}"),
        Ok(Err(reason)) => {
            eprintln!("refused: {reason}");
            std::process::exit(1)
        }
        Err(_) => std::process::exit(1),
    }
}
