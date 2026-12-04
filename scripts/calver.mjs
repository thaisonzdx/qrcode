#!/usr/bin/env node
// Sets package.json "version" to today's calendar version, YY.M.D (e.g. 26.12.4).
// Month and day are not zero-padded: semver, and so npm, rejects leading zeros.
import { execFileSync } from "node:child_process";

const now = new Date();
const version = `${now.getFullYear() % 100}.${now.getMonth() + 1}.${now.getDate()}`;

execFileSync("npm", ["version", version, "--no-git-tag-version", "--allow-same-version"], {
  stdio: "inherit",
});
