import { spawnSync } from "child_process";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { CONFIG_DIR } from "./storage";

/*
 * One-time migration from the project's old name ("NippleTuner"). The old
 * names below are intentional: they're what older versions left on disk.
 */
const XDG_CONFIG = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
const OLD_CONFIG_DIR = path.join(XDG_CONFIG, "NippleTuner");
const OLD_AUTOSTART = path.join(XDG_CONFIG, "autostart", "nippletuner.desktop");
const OLD_UNIT_NAME = "nippletuner.service";
const OLD_UNIT_FILE = path.join(XDG_CONFIG, "systemd", "user", OLD_UNIT_NAME);

/** Old udev rule name (the permission check accepts either). */
export const OLD_UDEV_RULE_FILE = "/etc/udev/rules.d/60-nippletuner-uinput.rules";
/** Old export file formats (import accepts either). */
export const OLD_FILE_FORMATS = { profile: "nippletuner-profile", curve: "nippletuner-curve" };
/** Old theme-relaunch marker (see themeLaunch.ts). */
export const OLD_THEME_MARK = "NIPPLETUNER_THEME";

export interface MigrationResult {
	/** The autostart entry existed under the old name and should be recreated. */
	reinstallAutostart: boolean;
	/** The background service existed under the old name and should be reinstalled. */
	reinstallService: boolean;
}

/**
 * Moves settings/profiles/curves to the new folder and removes the old
 * autostart entry and systemd unit (the caller recreates them under the new
 * name). Safe to run every start: it does nothing once migrated.
 */
export function migrateFromOldName(): MigrationResult {
	const result: MigrationResult = { reinstallAutostart: false, reinstallService: false };

	if (fs.existsSync(OLD_CONFIG_DIR) && !fs.existsSync(CONFIG_DIR)) {
		try {
			fs.renameSync(OLD_CONFIG_DIR, CONFIG_DIR);
			console.log(`Moved settings from ${OLD_CONFIG_DIR} to ${CONFIG_DIR}`);
		} catch (err: any) {
			console.error(`Couldn't move ${OLD_CONFIG_DIR}: ${err?.message ?? err}`);
		}
	}

	if (fs.existsSync(OLD_AUTOSTART)) {
		try {
			fs.unlinkSync(OLD_AUTOSTART);
			result.reinstallAutostart = true;
		} catch { /* leave it */ }
	}

	if (fs.existsSync(OLD_UNIT_FILE)) {
		spawnSync("systemctl", ["--user", "disable", "--now", OLD_UNIT_NAME]);
		try {
			fs.unlinkSync(OLD_UNIT_FILE);
		} catch { /* leave it */ }
		spawnSync("systemctl", ["--user", "daemon-reload"]);
		result.reinstallService = true;
	}
	return result;
}
