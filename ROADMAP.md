# Roadmap

What's planned for PG Dash (Next). Plans can change; ideas and votes are welcome in [Issues](https://github.com/power-geek-tech/pg-dash-next/issues). Everything that has shipped is in the [changelog](CHANGELOG.md).

## Next up

- **Localization: PG Dash in your language.** PG Dash's own text is in American English today. This project makes it ready for any language, then adds languages one at a time:
  - **Ready for translation first.** All of PG Dash's text moves into one list that can be translated, with plurals and word order handled properly. English stays exactly as it is.
  - **Dates and times in your language.** Day and month names and the way dates are written follow the language. Units, the clock format and the time zone can still be set for each display.
  - **Follows your Home Assistant profile.** PG Dash uses the language set in your Home Assistant profile, with a choice for each display, and falls back to English for a language it doesn't have yet.
  - **The first languages: Italian, Norwegian, Dutch and Greek,** asked for in [issue 9](https://github.com/power-geek-tech/pg-dash-next/issues/9), [issue 22](https://github.com/power-geek-tech/pg-dash-next/issues/22), [issue 37](https://github.com/power-geek-tech/pg-dash-next/issues/37) and [issue 51](https://github.com/power-geek-tech/pg-dash-next/issues/51). Each one will be checked by people who speak it before it ships. More can follow the same way, and help with translations is welcome.

## Later

Ideas without a date.

**Home and pages**

- **Each Home Assistant card placed on its own on Classic Home** ([issue 52](https://github.com/power-geek-tech/pg-dash-next/issues/52)), so different cards can go in different columns in Arrange Home. Since 3.9.1 they can be put in order, but they still move as one card.
- **Sensor tiles for any reading.** Tiles Home has *Room reading* tiles for temperature, humidity and air quality; this would let any sensor (power, a battery, a counter) be a tile, on Tiles and on Classic Home.
- **More than one Custom Home room.** Classic Home has one section you name and fill yourself (since 2.15.0); more of them, each with its own name.
- **Pages you make yourself, with PG Dash's own tiles.** Pages of Home Assistant cards are already possible; this would let a page hold PG Dash's own tiles for the devices, readings and actions you choose, such as a Network page with Pi-hole's filtering and a switch for the Wi-Fi.
- **An Energy page.** A page of its own for the house's energy, built on Home Assistant's Energy dashboard: today's use and solar against other days, the grid, solar and battery flow, cost where Home Assistant has prices, and the devices using the most. Home's Energy card stays as the quick look.
- **Resize cards freely.** Cards and tiles can already be moved; this would add free resizing, with a reset to put things back. [Panalume](https://github.com/leacho73/panalume) is one example of the idea.
- **A rethink of the dock.** As pages are added, the dock may need to change how it works, perhaps by grouping some pages under one button. This needs a design first.

**Devices and rooms**

- **Controls for more kinds of device,** starting with vacuums (start, pause, send home, and rooms where the integration offers them).
- **Change an item's icon.** Press and hold a light, switch, fan or other item and choose *Change icon*, on this display only by default, from PG Dash's line icons or Home Assistant's. Admins could also save it in Home Assistant itself.
- **Add a room from PG Dash.** Settings → *Add a room*, with a checkbox for admins to create it in Home Assistant too.
- **The PG button's press and hold.** A tap can already open the screen saver, a page or a device; a hold could do a second action of your choice.

**People and family**

- **Share a display across Home Assistant users.** Today, Sync works only between devices signed in as the same user, since Home Assistant keeps each user's settings apart. With Home Assistant 2025.12 or newer, an administrator could mark a display as **Shared**, and a device signed in as any user could sync with it, for example fine-tuning on a computer as yourself while the wall panel, signed in as its own user, follows along live. Only administrators could change a shared display, which is Home Assistant's own rule for this storage. Each device would keep its own layout and screen settings, and settings marked *every display* would reach every user's displays. Everyone in the home could see a shared display's settings (names of rooms and devices, never passwords).
- **A kid's own chores on their Home.** Chores already have people on the Family page; a display set to a person could show that person's chores on Home.
- **Clan Radar status on People tiles.** For homes that use the [Clan Radar](https://github.com/hurrell87/Clan-Radar) integration, each person's tile and popup could show what Clan Radar says they're doing, such as *Driving* or *At School*, and since when, plus their speed while driving. Optional: nothing changes without Clan Radar, and PG Dash would find its entities by their unique IDs, so renaming them doesn't break it.

**Screen savers and looks**

- **Photo Album, a screen saver.** Your photos from Home Assistant's media sources (Immich albums, My media folders) as one of the screen savers and on the Schedule: in order or shuffled, a new photo every 15 seconds to 5 minutes, with a soft crossfade. It may start with one album only. This needs research first; if it's too heavy for the dashboard, it's dropped.
- **More ways to personalize.** Palettes, card shapes, navigation styles and presets you can share, with ideas from [myHA Theme Park](https://github.com/jingle-jew/mha-theme-park).

**Behind the scenes**

- **Beta features.** A Beta tab in Settings to try newer features before they're finished, with the stable version as the default.
- **A companion Home Assistant integration,** if some features turn out to need one.

## Not planned

- **Display scaling.** The size control has been off since 2.0. It returns only if people ask for it.
