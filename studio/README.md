# Picture studio

Holds and exports the still lifes on the site. Not part of the app: it has its own packages and never ships.

- `originals/`: every picture on the site. Canva made the four fashion campaigns and `beauty-launch`; Google Flow (Nano Banana 3) made the other 22 on 24 December 2026. Prompts are in `canva-prompts.md`. Flow stamps a faint star in the lower right as its AI label, required in the owner's region. Leave it in.
- `scenes.js`, `kit.js`: the earlier 3D path-traced versions. Nothing on the site uses them now.

```bash
cd studio && npm install --legacy-peer-deps && npm start
# then open, for example:
# http://localhost:4321/?sheet=kabu-hello,batch&size=860&samples=44&prefix=
node export.mjs   # writes public/art at two sizes
node sheet.mjs                            # contact sheet of previews (prefix p-)
```

`?sheet=all` renders everything as small previews. To replace a picture, put a square JPG with the same name in `originals/` and run `export.mjs`. If a render with that name is also in `out/`, delete it first.
