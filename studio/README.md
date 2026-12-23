# Picture studio

Makes the still lifes on the site. Not part of the app: it has its own packages and never ships.

- `originals/`: five pictures generated with Canva (the four fashion campaigns and `beauty-launch`).
- `scenes.js`, `kit.js`: every other picture, built as a 3D scene and path-traced in the browser (needs a graphics card and WebGPU).

```bash
cd studio && npm install --legacy-peer-deps && npm start
# then open, for example:
# http://localhost:4321/?sheet=kabu-hello,batch&size=860&samples=44&prefix=
node export.mjs   # writes public/art at two sizes
node sheet.mjs                            # contact sheet of previews (prefix p-)
```

`?sheet=all` renders everything as small previews. To replace a picture, put a square JPG with the same name in `originals/` and run `export.mjs`. If a render with that name is also in `out/`, delete it first.
