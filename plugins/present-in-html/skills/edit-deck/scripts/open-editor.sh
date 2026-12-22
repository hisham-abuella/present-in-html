#!/bin/bash
# Open a present-in-html deck in the text editor, served from the deck's own folder so its images and fonts show.
#   open-editor.sh path/to/deck.html [port]    copy the editor beside the deck, start a local server, open the browser
#   open-editor.sh --stop path/to/deck.html    stop that server and remove the temporary editor copy
# The editor only opens ?deck= paths from its own folder, which is why it is copied next to the deck (as kp-editor.html).
# The server (serve-editor.py) hands out only the editor, this deck and media/font/CSS files: no listing, no dotfiles,
# no other documents, Host checked, and it exits after 4 idle hours. The deck's scripts run in the editor page, so open
# only decks you trust (your own, or one you have read); see SKILL.md.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EDITOR_SRC="$HERE/../assets/editor.html"
MARK='<!-- kp-editor copy: made by open-editor.sh, removed by --stop -->'

if [ "${1:-}" = "--stop" ]; then
    DIR="$(cd "$(dirname "${2:?usage: open-editor.sh --stop deck.html}")" && pwd)"
    if [ -f "$DIR/.kp-editor.pid" ]; then
        PID="$(cat "$DIR/.kp-editor.pid")"
        # kill only our own server: the PID must still belong to serve-editor.py (it may have been reused since)
        if [[ "$PID" =~ ^[0-9]+$ ]] && ps -p "$PID" -o command= 2>/dev/null | grep -q 'serve-editor.py'; then kill "$PID" 2>/dev/null || true; fi
    fi
    [ -L "$DIR/.kp-editor.pid" ] || rm -f "$DIR/.kp-editor.pid"
    if [ ! -L "$DIR/kp-editor.html" ] && [ -f "$DIR/kp-editor.html" ] && head -c 200 "$DIR/kp-editor.html" | grep -qF "$MARK"; then rm -f "$DIR/kp-editor.html"; fi
    echo "editor stopped; removed the editor copy in $DIR"
    exit 0
fi

DECK="${1:?usage: open-editor.sh deck.html [port]}"
[ -f "$DECK" ] || { echo "no such file: $DECK" >&2; exit 1; }
grep -q 'SLIDES:START' "$DECK" || echo "warning: $DECK does not look like a present-in-html deck (no SLIDES:START marker)" >&2
DIR="$(cd "$(dirname "$DECK")" && pwd)"; NAME="$(basename "$DECK")"
if [ -n "${2:-}" ]; then { [[ "$2" =~ ^[1-9][0-9]{3,4}$ ]] && [ "$2" -ge 1024 ] && [ "$2" -le 65535 ]; } || { echo "port must be a number from 1024 to 65535" >&2; exit 2; }; PORT="$2"
else PORT=$(( 20000 + RANDOM % 40000 )); fi
while lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; do PORT=$((PORT + 1)); done

# never write through a link someone planted in the deck's folder
for f in kp-editor.html .kp-editor.pid; do [ -L "$DIR/$f" ] && { echo "$DIR/$f is a symbolic link; remove it first" >&2; exit 1; }; done
if [ -f "$DIR/kp-editor.html" ] && ! head -c 200 "$DIR/kp-editor.html" | grep -qF "$MARK"; then
    echo "$DIR/kp-editor.html exists and was not made by this script; move it first" >&2; exit 1; fi
{ head -n 1 "$EDITOR_SRC"; printf '%s\n' "$MARK"; tail -n +2 "$EDITOR_SRC"; } > "$DIR/kp-editor.html"
python3 -I "$HERE/serve-editor.py" "$DIR" "$NAME" "$PORT" >/dev/null 2>&1 &
echo $! > "$DIR/.kp-editor.pid"
sleep 1
kill -0 "$(cat "$DIR/.kp-editor.pid")" 2>/dev/null || { echo "the editor server did not start (port $PORT busy?)" >&2; rm -f "$DIR/.kp-editor.pid" "$DIR/kp-editor.html"; exit 1; }

# ?deck= accepts only a plain relative name (letters, digits, - and _); otherwise the user picks the file with "Open deck"
if [[ "$NAME" =~ ^[A-Za-z0-9_-]+\.html?$ ]]; then URL="http://127.0.0.1:$PORT/kp-editor.html?deck=$NAME"
else URL="http://127.0.0.1:$PORT/kp-editor.html"; echo "note: the file name has characters ?deck= refuses; use Open deck and pick $NAME"; fi

if command -v open >/dev/null; then open "$URL"; elif command -v xdg-open >/dev/null; then xdg-open "$URL"; fi
echo "editor: $URL"
echo "stop:   $0 --stop \"$DECK\""
