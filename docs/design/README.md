# Design references

Standalone HTML mockups. Open them straight in a browser: no build step. They need an internet
connection for the Google Fonts, and nothing else.

| File                                           | What it is                                                                                                                                                                                                                                                                 |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [margin-notes-web.html](margin-notes-web.html) | **Margin Notes**, the chosen direction for the desktop web app (#36). White paper, joy yellow as a highlighter, a yellow thumb-index sidebar, light and dark modes. Click **I read today**, write a reflection and switch Appearance in the sidebar to see how it behaves. |

These are references, not the app itself. Building Margin Notes into `src/` is separate work.

## Rules that carry into the real app

- **I read today** counts anything the person read, not only the day's chapter.
- Checking in opens the reflection box straight away, with the cursor in it. The box closes with an
  X in its top-right corner, and a **Write a reflection** / **Hide reflection** button opens or
  closes it at any time. There is no "Not now" button.
- Buttons are joy yellow `#FBE106` with navy text. Links stay cobalt.
