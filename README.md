# Turn Timer

A turn timer for kids. Everybody gets the same time, and the timer says when it's the next kid's turn.

Public code, free for families.

## What it does

- Add the kids' names, give each one a color and drag them into order.
- Pick how long a turn takes, from a preset or by typing it.
- Press start. The screen fills with the kid's color and drains as the time runs out.
- An alarm plays at the end. There are nine to choose from.
- In Settings, turns can start by themselves, with a "Get ready" countdown before each one.
- Links that leave the app sit behind a math question, so little kids stay in.

Add as many names as you like. Everything is unlocked and there is nothing to buy.

## What you need

| | |
|---|---|
| A Mac | It needs a lot of free space, because Xcode is big. |
| Xcode 27.1 or newer | Apple's free program for building apps. Last tested with Xcode 27.3. |
| Homebrew, Node.js and CocoaPods | Free helper programs. The steps below install them. |
| An iPhone or iPad with iOS 16.4 or newer | And a cable that connects it to the Mac. |
| An Apple Account | The one you already use for the App Store is fine. |

With a free Apple Account the app stops opening after 7 days, and you do step 6 again. With the paid Apple Developer Program ($99 a year) it lasts longer.

You don't need any keys, passwords for other services, or a server. The app works without internet. Android is not tested.

## Put it on your iPhone

You don't have to know how to code. Go one step at a time. The first time takes a while, mostly waiting for downloads.

### 1. Install Xcode

1. Open the App Store on your Mac, search for **Xcode** and install it.
2. Open Xcode once and agree to what it asks.
3. If it asks which platforms you want, pick **iOS**. If it doesn't ask, open **Xcode > Settings > Components** and press **Get** next to iOS.
4. Open **Xcode > Settings > Accounts**, press **+**, choose **Apple Account** and sign in.

### 2. Install the helper programs

Terminal is an app on every Mac where you type commands. Press Command and Space, type **Terminal** and press Return.

To run a command, copy it, paste it into Terminal and press Return. Wait until it's finished before you paste the next one.

1. Go to [brew.sh](https://brew.sh), copy the install command from the top of the page and run it. It asks for your Mac password. You won't see anything while you type it, that's normal. At the end it may show a few more commands under **Next steps**. Run those too.
2. Install Node.js and CocoaPods:

   ```bash
   brew install node cocoapods
   ```

3. Check that it worked. This should show a number like v22.13.0 or higher:

   ```bash
   node -v
   ```

### 3. Get the code

1. At the top of this page, press the green **Code** button, then **Download ZIP**.
2. Open your Downloads folder and double-click the ZIP file. You get a folder with the code in it.
3. In Terminal, type `cd` and a space. Drag the folder from Downloads into the Terminal window and press Return. Terminal now works inside that folder.

If you close Terminal later, do number 3 again before you go on.

### 4. Give the app your own ID

Apple wants every app to have an ID that nobody else uses.

1. Open the file that holds it:

   ```bash
   open -e app.json
   ```

2. Find `com.example.turntimer`. It is there twice. Change both to something of your own without spaces, like `com.ourfamily.turntimer`.
3. Save the file and close it.

### 5. Get the project ready

1. Download the parts the app is made of:

   ```bash
   npm ci
   ```

2. Make the project for Xcode:

   ```bash
   npx expo prebuild -p ios
   ```

3. Open it:

   ```bash
   open ios/TurnTimer.xcworkspace
   ```

4. In Xcode, click **TurnTimer** at the very top of the list on the left. In the middle, click **TurnTimer** under Targets, then **Signing & Capabilities**.
5. Next to **Team**, pick your own name.

### 6. Put it on the phone

1. Connect the iPhone to the Mac with the cable and unlock it.
2. If the phone asks **Trust This Computer?**, tap **Trust** and type the phone's passcode.
3. On the phone, open **Settings > Privacy & Security > Developer Mode** and turn it on. The phone restarts. If you don't see Developer Mode, keep the phone connected, open Xcode and look again.
4. In Terminal, build the app and send it over. If it shows a list, pick your phone with the arrow keys and press Return:

   ```bash
   npx expo run:ios --device --configuration Release
   ```

5. The first time, the phone may say the developer isn't trusted. Open **Settings > General > VPN & Device Management** on the phone, tap your account and tap **Trust**. Then open Turn Timer.

### If something goes wrong

- **"command not found"**: close Terminal, open it again and go back into the folder (step 3, number 3).
- **It says something about signing or a team**: do step 5, numbers 3 to 5 again.
- **It says the ID isn't available**: pick another one in step 4, then do step 5 again from number 2.

## Make it yours

Everything here is optional.

- **Your own links.** `src/constants/links.ts` has empty places for a support email, a help page, a privacy policy and more. Fill one in and its row shows up in Settings. Empty ones stay hidden.
- **Your own sounds.** Put the file in `assets/sounds` and add a line to `src/constants/sounds.ts`.
- **Your own icon.** Replace the pictures in `assets`.

To check your changes:

```bash
npx tsc --noEmit
npm test
```

## Privacy

Names, colors and settings are saved on the phone. The app doesn't send them anywhere, and it has no tracking, ads or crash reporting.

## What the license allows

The code is under the [PolyForm Noncommercial License 1.0.0](LICENSE). In short:

- **Yes:** use it at home, change it, and share it with others for free. Schools, charities and other groups named in the license can use it too.
- **No:** sell it, or use it to make money.
- **If you pass it on:** include the `LICENSE` file with its "Required Notice" line.

The license itself is what counts, not this summary.

### Name and pictures

The Turn Timer name and the pictures in `assets` are not part of that license. The icon was made for Turn Timer with OpenAI's image tool, and the other pictures come from it. You may pass the pictures on unchanged together with the code. They aren't free to use for anything else, so use your own if you make a different app out of this one.

### Sound credits

The sounds have their own licenses. These four need a credit wherever you share them:

- "Monkeys Spinning Monkeys", "Merry Go" and "Silly Fun" by Kevin MacLeod ([incompetech.com](https://incompetech.com)), licensed under [Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/)
- "Fanfare" by Ted Kerr, 2015 ([opengameart.org](https://opengameart.org/content/fanfare-0)), licensed under [Creative Commons: By Attribution 3.0](https://creativecommons.org/licenses/by/3.0/)

These are free to use without a credit. Thank you to celestialghost8 (Victory 8-Bit), Emma_MA (Triumphant), MintoDog (Racing Victory) and cynicmusic (Victory Fanfare). Level Complete was made for this copy.

[CREDITS.md](CREDITS.md) has the links to every sound.
