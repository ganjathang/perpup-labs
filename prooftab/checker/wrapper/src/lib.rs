//! Plain-ABI browser wrapper around nanoda.
//!
//! A refusal is either a returned 0 or a wasm trap. After both, the host reads the reason
//! through `error_ptr` and `error_len`. Everything except a returned 1 means "not verified".

pub mod chunk;
pub mod claim;
pub mod columns;
pub mod fingerprint;
pub mod sha256;
pub mod statement;

#[cfg(target_arch = "wasm32")]
mod abi {
    use crate::chunk::{check_chunk, POSITION};
    use std::sync::Mutex;

    #[link(wasm_import_module = "host")]
    extern "C" {
        fn progress(phase: u32, done: u32, total: u32, name: *const u8, name_len: usize);
    }

    static OUTPUT: Mutex<String> = Mutex::new(String::new());
    static ERROR: Mutex<String> = Mutex::new(String::new());

    fn report(phase: u32, done: usize, total: usize, name: &str) {
        // SAFETY: the host only reads `name` during the call and has no access to other state.
        unsafe { progress(phase, done as u32, total as u32, name.as_ptr(), name.len()) }
    }

    #[no_mangle]
    pub extern "C" fn alloc(len: usize) -> *mut u8 { Box::into_raw(vec![0u8; len].into_boxed_slice()).cast() }

    /// Takes ownership of all three buffers. Returns 1 only when every selected unit was accepted.
    ///
    /// # Safety
    /// Each pointer must come from `alloc` with exactly the given length.
    #[no_mangle]
    pub unsafe extern "C" fn check(
        file: *mut u8, file_len: usize, ranges: *mut u8, ranges_len: usize, show: *mut u8, show_len: usize,
    ) -> u32 {
        let take = |p: *mut u8, n: usize| Box::from_raw(std::ptr::slice_from_raw_parts_mut(p, n)).into_vec();
        let text = |p, n| String::from_utf8(take(p, n)).expect("arguments must be UTF-8");
        std::panic::set_hook(Box::new(|info| *ERROR.lock().unwrap() = info.to_string()));
        match check_chunk(take(file, file_len), &text(ranges, ranges_len), &text(show, show_len), report) {
            Ok(result) => {
                *OUTPUT.lock().unwrap() = result;
                1
            }
            Err(message) => {
                *ERROR.lock().unwrap() = message;
                0
            }
        }
    }

    #[no_mangle]
    pub extern "C" fn output_ptr() -> *const u8 { OUTPUT.lock().unwrap().as_ptr() }
    #[no_mangle]
    pub extern "C" fn output_len() -> usize { OUTPUT.lock().unwrap().len() }

    /// Joins the panic text or parser message with the position where the check stopped.
    #[no_mangle]
    pub extern "C" fn error_ptr() -> *const u8 {
        let mut error = ERROR.lock().unwrap();
        if error.is_empty() {
            error.push_str(&nanoda_lib::wasm_support::LAST.lock().unwrap());
        }
        let position = std::mem::take(&mut *POSITION.lock().unwrap());
        if !position.is_empty() {
            error.push_str(&format!(" [{position}]"));
        }
        error.as_ptr()
    }
    #[no_mangle]
    pub extern "C" fn error_len() -> usize { ERROR.lock().unwrap().len() }
}
