import { serveAsHelper } from "./checker.js";
// Without data: only say that the script is loaded.
onmessage = ({ data }) => data ? serveAsHelper(data) : postMessage("ready");
