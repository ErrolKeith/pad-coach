// Fails `yarn install` with a clear message when Node doesn't satisfy `engines.node`
// in package.json. Yarn 4 doesn't enforce `engines` itself. Volta users already get
// the pinned version; this catches everyone else before the tools fail in odd ways.
//
// Deliberately written in old JavaScript (no optional chaining, no dependencies) so
// it runs on the old Node versions it is meant to reject. Supports the range forms
// package.json uses: "^X.Y.Z", ">=X.Y.Z" and "||" between them.

"use strict";

var range = require("../package.json").engines.node;
var current = process.versions.node;

function parse(v) {
  return v.split(".").map(function (n) {
    return parseInt(n, 10) || 0;
  });
}

function compare(a, b) {
  for (var i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

function satisfies(version, part) {
  var v = parse(version);
  var m = /^\s*(\^|>=)\s*(\d+\.\d+\.\d+)\s*$/.exec(part);
  if (!m) throw new Error("check-node: unsupported range '" + part + "'");
  var min = parse(m[2]);
  if (compare(v, min) < 0) return false;
  return m[1] === ">=" || v[0] === min[0];
}

var ok = range.split("||").some(function (part) {
  return satisfies(current, part);
});

if (!ok) {
  console.error(
    "\nPad Coach needs Node " +
      range +
      ", but this is Node " +
      current +
      ".\n" +
      "With Volta (https://volta.sh) the pinned version is used automatically;\n" +
      "otherwise install a supported Node version and run `yarn install` again.\n",
  );
  process.exit(1);
}
