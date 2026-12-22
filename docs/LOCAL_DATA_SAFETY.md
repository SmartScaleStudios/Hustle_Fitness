# Local Data Safety

This Hustle Fitness working snapshot continues to use browser `localStorage`. It does not add a server, account system, cloud backup, or cross-device synchronization.

## Save behavior

- Every application update is applied to a cloned in-memory state and then saved. A successful write is verified by reading the stored value back.
- If storage is unavailable or a write fails (including quota errors), the update remains in the current tab's memory and the application reports that it was not saved. Settings provides a recovery export and a retry action.
- The primary data key remains `hustle-fitness:data:v1`; existing installations are not reset by this release.

## Corrupt-data recovery

When the primary value cannot be parsed as a valid application object, the store preserves the original raw string under `hustle-fitness:data:v1:corrupt-backup` when possible, retains it in memory for export, and blocks ordinary writes. This prevents the empty fallback state from silently overwriting the damaged source. The recovery export includes both the original raw value and the current tab's in-memory state. Resetting local data remains an explicit, separately confirmed destructive action.

## Multiple tabs

When supported, the store uses the browser Web Locks API to serialize writes. Before writing, it compares the current primary value with the exact value loaded by that tab. A stale tab that detects a newer save is marked conflicted and cannot overwrite it; the user can export the local draft or explicitly load the latest saved version. Storage events and a `BroadcastChannel` notification keep clean tabs current.

`localStorage` does not provide an atomic compare-and-swap primitive. Browsers without Web Locks therefore use the snapshot check and cross-tab notifications as a conservative fallback; no implementation using `localStorage` alone can promise protection against every simultaneous cross-process write race. This remains local-device conflict detection, not cloud synchronization or a transactional database.

## Weight storage and legacy migration

New workout set weights and routine starting weights are stored as kilograms (`weightUnit: "kg"`) regardless of the selected display preference. Values are converted when they are entered and displayed. Workout volume and strength history use the same canonical value.

Older records do not contain enough metadata to prove whether each historical value was entered in pounds or kilograms. The first upgrade that finds such records asks the user to explicitly select the unit those legacy values represent; no unit is preselected. Only after confirmation are the values converted, tagged, and migrated. The confirmed unit becomes the initial display preference so the displayed numeric values stay the same after conversion. This is a user-confirmed assumption for untagged legacy records, not proof of the unit originally used. In particular, older entries created after switching the display preference may have mixed units that cannot be reconstructed from the saved data alone. Historical workout volume is recalculated from migrated completed sets. Where an older history row has an aggregate volume but no underlying set details, that summary is converted using the explicitly confirmed unit. If the user cannot determine the correct unit, they should export a recovery copy before making a choice.

## User responsibilities

The recovery export is a local file and may contain personal workout, nutrition, or goal information. Store it securely. It is not encrypted or uploaded by Hustle Fitness. Browser storage can still be cleared by the user, browser settings, private-browsing behavior, or device failure; keep independent exports for important data.
