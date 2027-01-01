# Command line

```sh
npm install -g automas     # or run without installing: npx automas
```

Needs Node.js 22.12 or later.

## Set up

```sh
automas init
```

It asks for your API key (hidden) and sender ID, and saves them to
`~/.config/automas/config.json` (`%APPDATA%\automas\config.json` on Windows). The key is stored as
plain text. On macOS and Linux only your user can read the file.

Environment variables `AUTOMAS_API_KEY` and `AUTOMAS_SENDER_ID` take priority over the saved file,
which suits CI. There is no `--api-key` flag, so the key stays out of shell history.

A `.env` file in the current folder is not read by the `automas` command itself. Some runners, such
as Bun, may load it for you, so avoid running the command inside folders you do not trust.

Run `automas` with no arguments for a menu.

## Send

```sh
automas sms send -t 01712345678 01812345678 -m "Office closed tomorrow"
automas sms send --to-file numbers.txt -m "আগামীকাল অফিস বন্ধ"
automas sms send -t 01712345678 -m "Test" --dry-run
```

You are asked to confirm, because sending costs money. In scripts, add `--yes`.

## Different message per number

```sh
automas sms send-many messages.csv
```

```csv
to,message,id
01712345678,"Rahim, your bill is ready",101
01812345678,"Karim, your bill is ready",102
```

A `.json` array of `{ "to", "message", "id" }` works too.

## Other commands

| Command | Does |
| --- | --- |
| `automas sms balance` | Shows the balance |
| `automas sms analyze "text"` | Encoding and number of parts, offline |
| `automas sms status 1000` | Explains a status code, offline |

## Scripting

`--json` prints JSON to standard output and never prompts.

```sh
automas sms send -t 01712345678 -m "Backup done" --yes --json
```

| Exit code | Meaning |
| --- | --- |
| 0 | Success |
| 1 | Failed |
| 2 | Wrong usage or settings |
| 3 | Some messages failed |
| 4 | Delivery unknown: check the panel before retrying |
| 130 | Cancelled |

::: warning
Do not retry automatically on exit code 3 or 4. You may send the same message twice.
:::
