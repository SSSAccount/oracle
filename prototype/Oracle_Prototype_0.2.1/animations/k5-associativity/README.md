# Oracle Manim lesson — one associativity rotation

The lesson is defined by `lesson.json`. It references the canonical `assets/k5.json` model and identifies the selected edge (`e14`), its source (`v08`) and target (`v09`). The browser guided-scene player reads this manifest directly. The optional Manim Community Edition scene reads the same manifest and dataset, so the two presentations share lesson data, step names and timing. They are currently separate renderers: the browser does not display a render exported from Manim.

## What learners use

Learners do not need to install Python or Manim. In Oracle, choose **Math Lab → Guided Scene**. The browser player supports play/pause, timeline seeking, previous/next steps, playback speed, keyboard stepping, and selecting a vertex to update the shared structural inspector. The browser does not execute Manim or Python; its scene interaction is implemented separately in JavaScript/SVG from the shared manifest and K₅ records. A verified exporter that turns the Manim-authored scene into the interactive browser lesson has not yet been implemented.

## What authors can use

ManimCE is optional and pinned to `0.22.1` in `pyproject.toml`. Authors can create an isolated environment, install the pinned package, edit `scene.py`, and render their own video output. Oracle's ordinary learner runtime does not depend on ManimCE.

From the prototype root:

```bash
python -m venv .venv
# Windows PowerShell
.venv\\Scripts\\Activate.ps1
# macOS/Linux
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install "manim==0.22.1"
manim -qm --fps 30 animations/k5-associativity/scene.py K5AssociativityRotation
```

Manim output is an author-side media artifact. The file `k5-associativity.en.draft.vtt` is an unsynchronized timing draft only. A rendered video, synchronized captions and reviewed media package are not bundled in this preview. No third-party SVG/HTML exporter is claimed to be installed or adopted; exporter compatibility with ManimCE `0.22.1` remains a separate prototype decision.

## Mathematical target

The scene highlights edge `e14`:

- `v08`: `((a(bc))(de))`
- `v09`: `(((ab)c)(de))`
- Local rewrite: `a(bc) → (ab)c`

The leaf order `a,b,c,d,e` and the outer factor `(de)` remain unchanged. The edge relation is read from `assets/k5.json`; the lesson does not claim to prove a new categorical or semantic theorem.

## Accessibility review still required

The browser controls are semantic HTML buttons, range input and select controls. The SVG vertex controls are keyboard focusable and can be activated with Enter or Space. Reduced-motion preference disables the continuous playback motion and allows step-by-step progression. These are implementation provisions, not a claim of completed accessibility validation. Before publishing a lesson, check screen-reader/browser interoperability, captions, transcripts, zoom/reflow, keyboard behavior and blind/low-vision user feedback.
