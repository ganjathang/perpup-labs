// Runs before the first paint: an address that asks for something of the ten questions never shows the answers above them.
const asked = new URLSearchParams(location.search);
if (["q", "read", "proof", "mode"].some((name) => asked.has(name))) document.documentElement.dataset.deep = "";
