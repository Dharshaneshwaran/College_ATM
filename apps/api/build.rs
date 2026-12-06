// Rebuild when a migration file is added (sqlx docs: `sqlx::migrate!` caveat on stable Rust).
fn main() {
    println!("cargo:rerun-if-changed=migrations");
}
