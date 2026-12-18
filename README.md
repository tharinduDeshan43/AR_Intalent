# Christmas AR Photo Booth

## Start the booth

1. Use current desktop Chrome or Edge and Node.js 24 LTS or newer. Node is installed on the development PC. On another PC, extract the entire ZIP to a local folder before running it.
2. Double-click **Start Christmas Booth.cmd**. Keep the console open. If the default browser is different, open **http://127.0.0.1:4173** in Chrome or Edge. The included production build works without internet or an npm install.
3. **Demo mode** uses 01-real-office.jpeg. The Winter scene panel controls Santa, the deer, window snowfall and a light dusting of floor snow. Both characters walk automatically.
4. Select **Start Camera**, allow camera access, then open the gear to select another input and **Reconnect**. The status bar shows the actual frame dimensions and camera rate. Rendering speed appears below. The microphone stays off.

**Storage** — Choose a downloads folder with plenty of free space on a local drive before the event. On this installation D: has substantially more free space than C:. Keep saved guest files out of the project and any synced folders. Keep the laptop powered, disable sleep for the event and leave the booth tab visible.

## Normal View for camera positioning

Choose **Normal View** below the preview, or open http://127.0.0.1:4173/?view=normal. Click **Start Camera**. The app prefers a camera with USB in its name when starting here. If another camera is already running, use **Camera input** to switch. The USB camera feed shows no decorations or prompts. Move the mount to align the chair, window and rails. Use **Full frame** to clear saved zoom, pan and mirror settings. Zoom in to enable horizontal and vertical adjustments.

Use **F** for a larger view, **G** to toggle the grid, and the optional **Office photo overlay** slider to compare the original room. The reference stays centered at its original aspect ratio. With a wide camera, align the central part and use Calibrate to refine individual decorations. Press **Esc** to leave fullscreen and choose **Return to AR** or press **R**. The same camera stays connected and keeps your framing. The audience window is blank and capture is disabled during positioning.

## Set the room

Lock the USB camera on a stand, in landscape orientation. Keep the top beam, green chair, cabinet faces and full rail loop visible. Mount close to the office photo viewpoint. Check the webcam's focus and exposure. Add a soft lamp above and slightly beside the camera to light faces against the bright window. Avoid glass reflections. Use the same camera framing all day.

1. With the chair empty, choose **Calibrate → Freeze frame**. **Before** shows the original image. **After** restores the artwork. In Framing, set zoom and pan, then mirror if wanted. The sign remains readable.
2. Choose Santa or Deer in the layer menu. The gold marker is the center of the route at foot level. Santa walks outside the window. Keep his route inside the pane masks. The deer walks across the floor to the right of the chair. Drag its marker clear of the guest, cabinet and train. Size changes the character and the route length. Use Freeze frame for precise placement.
3. Align the six window polygons with the glass. The mullions between them should be clear. Drag the points on Chair, Floor and Cabinet to fit the real furniture. Place Chair zone around the shoulders of a seated guest. Resume live and test the mask with a person in the chair.
4. The scene has no added props, sign, virtual train or headwear. The two character buttons toggle visibility. The snow sliders control the window and floor separately. Falling flakes stay inside the calibrated window. The real train stays visible.
5. Choose **Done**. Use **Export** in calibration to keep a backup. The browser remembers anchors, masks, crop, mirroring, scene visibility and snow settings for the camera and resolution on this localhost address. The frozen frame is temporary. Use Import on a replacement PC and check alignment again after moving the camera or changing framing.

## Hosted booth and phone downloads

Open the production Vercel site on the camera computer to share across networks. After **Photo** or **Both**, scan the QR code and open the HTTPS link. Mobile data works. The download contains only the JPEG. Anyone with the link can download that photo until the five-minute deadline, so keep the code private. Finish the download before **Retake**, **Next Guest** or **Discard**. These actions request immediate deletion. If a link expires, choose **New QR code**.

The hosted booth sends a still over HTTPS to the Vercel function, which encrypts it for temporary storage in the regional runtime cache. The camera feed and video stay on the computer. The cache can evict photos early. Save Photo retains the original, even when a large phone copy must be compressed. Closing the browser without connectivity can delay revocation until expiry. The hosted URL has its own saved camera settings and camera permission.

Production follows the GitHub main branch through the connected Vercel project. Keep the root at the repository root. The tracked vercel.json installs both dependency sets, builds Booth/dist and runs the API in one region. For local checks run npm ci, npm ci --prefix Booth, npm test and npm run build from the repository root.

## Local-only phone downloads

Connect the phone and booth to the same trusted Wi-Fi network. Use **Photo** or **Both**. Scan **Scan to download** on the review or fullscreen view, tap the link and accept the download if prompted. The code gives anyone on the local network with the link access to this JPEG via HTTP. The code stays off the separate TV and out of the saved media.

Finish downloading before **Next Guest**, **Retake** or **Discard**. Each closes the link. After five minutes, select **New QR code** to share the same photo again. The booth keeps the shared copy in memory. Networks that isolate wireless clients may block phone access. **Save Photo** works offline.

## TV and controls

**Extended TV** — Connect HDMI and use Windows+P → Extend. Choose **TV Display**, move the new window to the TV and double-click its image for fullscreen. The laptop controls and reviews are private. Keep the operator page visible. Enable pop-ups for localhost if blocked.

**Guest fullscreen on a single or duplicated screen** — Start the camera in AR View and click the fullscreen icon or press **F**. Hand the guest the mouse. **Capture Photo** starts a three-second countdown. The photo and QR code appear together. **Retake** starts another countdown and **Next Guest** returns to the live camera. Both close the previous QR link, so finish the phone download first. These actions stay in fullscreen. Press **Esc** to return to the operator screen. The browser or operating system may also end native fullscreen.

| Key | Action |
| --- | --- |
| P | Three-second countdown and high-quality photo |
| V | Countdown and silent video, default 10 seconds, adjustable 5–15 |
| B | One countdown, video and a separate still at about 90% |
| J / M | Save pending JPEG or movie |
| N | Clear pending captures and prepare for the next guest |

Seat one guest in the green chair. The booth uses local person segmentation to keep the guest in front. Capture starts only with the buttons or P, V and B. Photo and Both bring Santa and the deer to opposite sides for the still. If the camera view is different from the demo, verify both positions in a test photo.

**Review** the results on the laptop. Click Save Photo and Save Video separately. Check Downloads for the timestamped .jpg and .mp4 or .webm files. A browser may request permission for multiple downloads. Retake replaces the pending take. Discard and Next Guest release both in-memory previews. Stop Camera before closing. Close the console or press Ctrl+C there to shut down the server.

## Rehearsal checklist

- [ ] Start offline and check storage space. Test the exact USB port and TV at event resolution. Verify that the invitation appears without controls on the public display.
- [ ] Leave the chair empty and walk past the edge. Check that no character wakes. Sit and raise both hands. Check hair, glasses, hands crossing the window, dark clothing, legs and the chair arms. Check the reset after several seconds away.
- [ ] Check masks, the real train and both walking routes after changing lighting. Save a calibration backup.
- [ ] Record Both. View the downloaded still and play the entire clip. Verify movement, duration, face clarity and absence of UI. Test Retake, Next Guest and camera disconnect/reconnect.
- [ ] Run several consecutive guests. If the display slows, close other apps, connect power and check browser hardware acceleration. The scene reduces particles and inference resolution before lowering camera quality. If blocked, allow the camera in site settings, close other webcam apps and reconnect.

## Source and verification

From the project folder, run `node server.mjs` for the packaged build. For development use `npm ci` on a fresh machine, `npm run dev`, `npm test` and `npm run build`. Development and production localhost ports have separate browser storage. The app only serves dist on the loopback network interface.

Run browser checks with the packaged server running in another terminal. `node tests/controls.mjs` tests calibration, fullscreen, capture controls and error states. In PowerShell set `$env:BOOTH_BROWSER='msedge'` to test Edge. `node tests/browser.mjs` tests demo Both, the TV window and simulated input. `node tests/live.mjs` tests 1080p Both using Chrome's simulated moving camera. The optional `tests/mask.mjs` uses [Google's pose fixture](https://storage.googleapis.com/mediapipe-assets/pose.jpg) placed in .tmp/pose.jpg. Test images and captures stay in .tmp and are excluded from the ZIP.

Local assets and notices are in public/licenses and ARTWORK.md. The demo photo is supplied by the operator. The second reference photo is not part of the running application.
#   A R _ I n t a l e n t  
 
