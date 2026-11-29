import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

class Element {
  children = [];
  events = new Map();
  textContent = "";
  dataset = {};
  disabled = false;
  addEventListener(type, listener) {
    this.events.set(type, listener);
  }
  append(...children) {
    this.children.push(...children);
  }
  replaceChildren(...children) {
    this.children = children;
  }
  showModal() {
    this.open = true;
  }
  close() {
    this.open = false;
    this.events.get("close")?.();
  }
  click() {
    assert.equal(this.disabled, false);
    this.events.get("click")();
  }
}

const html = readFileSync(new URL("./Ravfia-Card-preview.html", import.meta.url), "utf8");
const elements = new Map(
  [...html.matchAll(/id="([^"]+)"/g)].map(([, id]) => [id, new Element()]),
);
const get = (id) => elements.get(id);
const controls = new Map(
  [...html.matchAll(/data-action="([^"]+)"/g)].map(([, action]) => {
    const button = new Element();
    button.dataset.action = action;
    return [action, button];
  }),
);
const dialog = new Element();
const document = {
  getElementById: get,
  querySelector: () => dialog,
  querySelectorAll: () => [...controls.values()],
  createElement: () => new Element(),
};
const [, script] = html.match(/<script>([\s\S]+)<\/script>/);
vm.runInNewContext(script, { document }, { filename: "Ravfia-Card-preview.html" });

assert.equal(get("balance").textContent, "$0.00");
for (const action of ["checkout", "fund"]) {
  controls.get(action).click();
  assert.equal(get("confirm").disabled, true);
  get("cancel").click();
}
for (const action of ["card", "bank", "fund", "checkout"]) {
  controls.get(action).click();
  get("confirm").click();
}
assert.equal(get("balance").textContent, "$76.00");
assert.equal(get("methods").children.length, 2);
assert.equal(get("activity").children.length, 4);
controls.get("card").click();
get("confirm").click();
assert.equal(get("methods").children.length, 2);
assert.equal(get("activity").children.length, 4);
get("reset").click();
assert.equal(get("balance").textContent, "$0.00");
assert.equal(get("methods").children[0].textContent, "No methods saved yet.");
console.log("Passed: four test flows, prerequisite checks, balance calculation and reset.");
