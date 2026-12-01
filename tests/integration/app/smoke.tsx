import assert from "node:assert/strict"
import { renderToStaticMarkup } from "react-dom/server"
import { EditorApp } from "./editor-app.js"
import { RendererApp } from "./renderer-app.js"

const renderer = renderToStaticMarkup(<RendererApp />)
assert.match(renderer, /Profile score/)
assert.match(renderer, /min="1" max="5" name="profileScore" value="3"/)
assert.match(renderer, /<legend>Contact<\/legend>/)

const editor = renderToStaticMarkup(<EditorApp />)
assert.match(editor, /Add Score/)
assert.match(editor, /aria-label="Reorder Profile score"/)
assert.match(editor, /Live preview/)
assert.match(editor, /min="1" max="5" name="profileScore" value="3"/)
console.log("Separate React app rendered both entry points and the registered custom field.")
