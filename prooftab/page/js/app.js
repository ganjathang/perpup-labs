// Which of the two pages this is. The ten questions are the page. The guided run of the earlier program and the
// demo with recordings live behind their own addresses and share nothing but the look.
import { drawFooter } from "./credits.js";

const query = new URLSearchParams(location.search);
const guided = query.get("mode") === "demo" || ["rule", "example", "sum", "large"].includes(query.get("proof"));

drawFooter(document.querySelector(".built"));
document.querySelector(guided ? "#ten" : "#guided").remove();
for (const el of document.querySelectorAll(guided ? "[data-ten]" : "[data-guided]")) el.remove();
document.querySelector(guided ? "#guided" : "#ten").hidden = false;
await import(guided ? "./guided.js" : "./ten.js");
