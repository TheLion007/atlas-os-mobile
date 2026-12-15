# Atlas OS on your phone — user guide

_Français : [GUIDE.fr.md](./GUIDE.fr.md)._

## What the app does today

The app pairs with your PC, **copies your plan** over Wi-Fi and shows **today** and **the days
ahead**, even when the PC is off. A **morning reminder** gives you the day’s plan. **Widgets** show it
on the home screen. A **timer** and a **stopwatch** record the time you work. This version is a
**preview**.

You need **Atlas OS 1.4.2 or newer** on your PC: versions 1.3.0 to 1.4.1 can pair, but fail to send
the plan.

## 1. Install the APK

1. On your phone, open the app repository's releases page
   (<https://github.com/TheLion007/atlas-os-mobile/releases>) and download
   `atlas-os-vX.Y.Z.apk`.
2. Open the downloaded file. Android says installing from this source is not allowed: tap
   **Settings**, turn on **Allow from this source** for your browser (or file manager), go back,
   then tap **Install**.
3. Updates install the same way, over the previous version: nothing is lost. You can turn the
   "unknown sources" permission off afterwards.

The APK is signed with the author's key. Only install it from the repository's releases page.

## Updating from the app (from 0.7.0)

In **Settings › Updates**: the installed version, **Check for updates** and the **Check for updates
automatically** switch.

- The automatic check is **on by default**, as in Atlas OS on the PC: shortly after opening, then
  every 4 hours while the app is used. It asks GitHub for the list of published versions; none of
  your data is sent.
- When a newer version exists: **"New version available"**. Tap **Download**, then **Install**, then
  confirm on Android's screen. Nothing is installed without you.
- Before opening the installer, the app checks that the file is Atlas OS, **signed with the same
  key** as your app, and newer. Otherwise it is refused and deleted.
- The first time, Android may ask you to allow Atlas OS to install apps.
- This is the **only** part of the app that uses the Internet. Syncing with the PC stays on Wi-Fi.

## 2. Pair with the QR code

1. Phone and PC must be on **the same Wi-Fi**.
2. On the PC, in Atlas OS: **Settings › Phone › Pair a phone**. A QR code appears, valid for
   **5 minutes**, for **one** phone only.
3. On the phone: **Scan the QR code** (allow the camera, it is used for nothing else) and point at
   the QR code.
4. "You're paired.": the phone shows up in the list under **Settings › Phone** on the PC.

## 3. Pair with the backup code (no camera)

1. On the PC, **Settings › Phone › Pair a phone**: next to the QR code is an 8-character **backup
   code** (for example `7K4M-9QX2`). Further down, Atlas OS shows **this PC's address** (for example
   `192.168.0.138:47613`).
2. On the phone: **Enter the code by hand**. Type the address (port 47613 is added if you leave it
   out), then the code: upper or lower case, it does not matter. Characters that look alike (0, O,
   1, I, L) never appear in these codes.
3. Tap **Pair**.

Neither the code nor the key ever travels over your Wi-Fi: phone and PC each compute them on their
own side (a password-based key exchange). After **5 wrong tries** the code is blocked (the QR code
too): show a new one on the PC with **New code**.

## 4. Syncing

- It happens **by itself**: when you open the app, when you come back to it, when Wi-Fi returns, and
  now and then in the background (every 15 minutes at best; Android decides, and some phones block
  it to save battery).
- **Wi-Fi only**, no account, no Internet. The plan is end-to-end encrypted with the key given at
  pairing.
- **Locked projects** (padlock) are never sent to the phone.
- At the top of the screen: **"Last sync … ago"** and the PC's name.
- The Atlas OS window may be closed: with **Stay available when the window is closed** (Settings ›
  Phone, on by default), the PC keeps a light standby next to the clock. It then sends the plan as it
  was when you closed the window. The PC must stay on.
- Away from the PC you see the **last copy received**, with the time of that copy. After **24 h**
  without a sync, a yellow banner says so.
- **Morning reminder**: 07:30 by default, change it in **Settings** (− and +, 5 minutes at a time;
  hold to go fast). It is scheduled on the phone for the next 7 days from the last copy, so it rings
  with the PC off and in airplane mode. A day with nothing planned stays quiet. Android asks you to
  allow notifications.
- The **28 days** tab shows the load of the first 7 days, then each day. At the bottom, **Not fitting
  yet** lists the tasks that go past the period (this needs an Atlas OS newer than 1.4.2).
- If the PC changed address, the app looks for it on the Wi-Fi (this may take a few seconds).
  Otherwise: **Change address**.
- **Pull the screen down** to sync right away.
- While a planned task is going on, **Today** shows it first under **Now**, with how much of the day's
  work is behind you.
- A task's colour tells its state: **red** late, **yellow** due, **blue** priority.

With Atlas OS 1.5.5 or newer, Today, 28 days and the widgets also mark heavy and light tasks (from
Atlas OS 1.5.6, medium ones too), and a task you left unfinished shows **Resuming** with your note.

### Done

On **Today**, tick the circle (or press **Done**) when a task is finished. The row stays in the list,
greyed, with “Done” and the time you worked on it; nothing takes its place, and its minutes count in
the day. The ring shows the planned minutes of the done tasks over the planned minutes of the day,
with “2/4 done”. A task left as “Not finished” stays in the day as “To resume” with its note and the
time left; it is in the total but never counted as done. A tick can be undone for a few seconds.

When nothing is left to do, Pip says **Day done** (everything done) or **Day wrapped up** (some tasks
to resume, shown below). **Give me more** takes the next task of the plan.

Done goes back to the PC at the next sync (**Atlas OS 1.6.0 or newer**). With an older Atlas OS the
buttons are hidden and the app says “Update Atlas OS”; nothing is lost and nothing crashes.

### Not finished

Tap a task (Today or 28 days), then **Not finished**: write where you are and the next step, and set
the time left. The time proposed is the task's estimate less what the timers already measured. It
works without the PC, even in airplane mode: the task says **waiting to sync**, and Atlas OS receives
it at the next sync, with Atlas OS open on the PC. Atlas OS then plans the task again from your next
working day, marked **Resuming**, with your note. If the task also changed on the PC in between, both
notes and both times are kept.

This needs Atlas OS 1.5.6 or newer. With an older one, the app says **Update Atlas OS to use this
feature**. Locked projects never reach the phone, so neither do their notes. Unpairing erases the
notes not sent yet, and says so first.

## Timer and stopwatch

The **Timer** tab is the PC's.

- **Timer**: 25, 50 or 90 minutes (− 5 and + 5 to adjust), then the break. **Finish and save** keeps
  the time already done.
- **Stopwatch**: counts the real time, with a 10 minute break every hour (on or off). During the
  break: **Skip the break** or **Postpone 10 min**.
- Choose what you are **working on** among the tasks of the plan, or **Free work**. On the **Now**
  card, **Time this task** does both at once.
- The count goes on with the app closed, and a notification tells you when it ends.
- **History**: sessions of a minute or more, by day. They are sent to the PC at the next sync,
  encrypted, and join the list of Atlas OS's Timer. This needs **Atlas OS 1.5.0 or newer**, open.
  Until then they are marked **not on the PC yet**.
- Unpairing the PC also erases this history from the phone.

## Widgets

Fourteen widgets for the home screen (they follow the system theme, dark or light, and work without the PC):

- **Done today** (2×2, 4×2, 4×4): what is finished, with the time worked. Nothing finished: Pip at rest.
- **Stopwatch** (2×1, 4×2): ▶ / ❚❚ and ■ without opening the app. The clock is Android’s own
  Chronometer, so it keeps counting by itself. What it timed joins your history at the next opening.
- **Day progress** (2×1, 2×2, 4×2): the ring, the percentage and “2/4 done”.
- **To do now** (2×2, 4×2): the next task, its intensity and a **Start** button that starts the
  stopwatch on it. It replaces “Next task”.
- **Day list** (4×2, 4×4): your day; finished tasks stay, ticked.

More, useful: **My assistant** (Pip’s mood), **To resume**, **My week** (bars), **Time worked**
(today and this week), **Last sync** (amber after 24 h), **Next deadline**. And three extras:
**Streak**, **28 days** (heat map) and **Shortcuts** (stopwatch, sync, open the app). Streak and
28 days only know the days when the app ran on this phone; a day with nothing planned neither
makes nor breaks a streak. There is no “idea” shortcut: the app has no idea capture.

Widgets never tick a task: tapping one opens the app, where finishing stays a deliberate gesture.
Pip shows at rest under 50 % of the day, joyful from 50 %, asleep when nothing is planned.

To add them: **Settings › Widgets** in the app, or long-press the home screen, then
**Widgets › Atlas OS**. Tapping a widget opens the app.

They are updated at every sync (in the background too), when a task ends and at least every half
hour; Android may delay these updates a little to save battery. Your task titles are then visible on
the home screen. **Locked projects** are never there, and unpairing empties the widgets.

## 5. Revoke a phone

- **From the PC:** Settings › Phone › **Remove** next to the phone. It receives nothing any more.
  The next time it reaches the PC, the app shows **"This PC no longer recognises you. Pair your
  phone again."** with a **Pair again** button.
  If it was the last paired phone, Atlas OS stops listening on the network (it answers no one): the
  app then shows "I can't find this PC" instead of the message above. This is intended: a PC with
  no paired phone does not announce itself on the network.
- **From the phone:** **Settings › Unpair this PC**. The phone forgets its key. Also remove it in
  Atlas OS (Settings › Phone).

## 6. Troubleshooting

| Message or symptom | What to do |
| --- | --- |
| The app closes as soon as it opens | Versions 0.4.0 to 0.7.0: install 0.7.1 or newer by hand, over it, without uninstalling. |
| "I can't find this PC" | Are phone and PC on the **same Wi-Fi** (not the "guest" network, not mobile data)? Is Atlas OS **open** on the PC? The **address** may have changed: use the one shown in Settings › Phone. |
| Nothing answers though all is right | **Windows firewall:** the first time Atlas OS listens on the network, Windows asks for permission. Choose **Private networks** and allow. If you refused: Windows › Security › Firewall › Allow an app, and tick "Private" for Atlas OS. Also check that your Wi-Fi is classed as a "Private network". |
| "This code has expired" | The QR code and the backup code last 5 minutes. Tap **New code** on the PC, then start again. |
| "This code was already used" | A code pairs one phone, once. Show a new one on the PC. |
| "Too many tries" | 5 wrong tries block the code, and the PC pauses the address for a minute. Show a new code, wait a minute, try again. |
| The code is refused though it is right | Check the address (and its port 47613). A backup code only works on the PC that shows it. |
| Several addresses in the QR code | Normal: the phone tries them one after the other. |
| "This PC no longer recognises you" | The phone was removed in Atlas OS: tap **Pair again**. |
| "PC not found" although it is on | Same Wi-Fi? Atlas OS open, or present next to the clock? Tap **Try again**, then **Change address** with the one in Settings › Phone. |
| "No Wi-Fi" | Syncing never uses mobile data. |
| "Clock mismatch" | Set the phone **and** the PC to automatic time. |
| "Sync failed" right after updating the app | Check the PC runs **Atlas OS 1.4.2 or newer**. |

If nothing works, note the exact message and the version numbers of Atlas OS (Settings) and of the
app (Settings), and open an issue on the repository.
