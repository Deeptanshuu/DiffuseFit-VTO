"use client";

import { useEffect, useRef, useState } from "react";
import { api, looks, sample, sheet, tryOn } from "./fitting";

const paths = {
  left: "M20 12H4m7-7-7 7 7 7",
  right: "M4 12h16m-7-7 7 7-7 7",
  external: "M5 19 19 5M6 5h13v13",
  compare: "M12 2v20M8 5H3v14h5m8 0h5V5h-5",
  close: "m5 5 14 14M5 19 19 5",
  upload: "M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5",
  download: "M12 3v13m-5-5 5 5 5-5M3 16v5h18v-5",
  plus: "M5 12h14M12 5v14",
};
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

function usePhoto(file: Blob | null) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!file) {
      setUrl("");
      return;
    }
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return url;
}

function Cell({
  index,
  product = false,
}: {
  index: number;
  product?: boolean;
}) {
  return (
    <span
      className={product ? "cell product" : "cell portrait"}
      style={{
        backgroundImage: "url(" + sheet + ")",
        backgroundPosition: index * 50 + "% " + (product ? "100%" : "0%"),
      }}
    />
  );
}

function Wardrobe({
  index,
  choose,
}: {
  index: number;
  choose: (i: number) => void;
}) {
  return (
    <div className="wardrobe" role="group" aria-label="Garments">
      {looks.map((look, i) => (
        <button
          key={look.name}
          aria-label={look.name}
          aria-pressed={i === index}
          onClick={() => choose(i)}
          type="button"
        >
          <Cell index={i} product />
        </button>
      ))}
    </div>
  );
}

function Viewer({
  index,
  studio,
  photo,
  result,
}: {
  index: number;
  studio: boolean;
  photo: string;
  result: string;
}) {
  const [compare, setCompare] = useState(false);
  const [split, setSplit] = useState(50);
  const before = index === 1 && !studio ? 0 : 1;
  const original = photo ? (
    <img src={photo} alt="Your original photo" />
  ) : (
    <Cell index={before} />
  );
  const canCompare = !studio || !!result;
  const viewer = useRef<HTMLElement>(null);
  useEffect(() => {
    if (result) viewer.current?.scrollIntoView({ block: "nearest" });
  }, [result]);
  return (
    <section
      ref={viewer}
      className={studio ? "viewer fitting" : "viewer"}
      aria-label="Fitting preview"
    >
      <div
        className="frame"
        role="img"
        aria-label={
          studio
            ? result
              ? "Generated try-on"
              : "Original photo"
            : "Model wearing the " + looks[index].name
        }
      >
        {studio ? (
          result ? (
            <img src={result} alt="Try-on result" />
          ) : (
            original
          )
        ) : (
          <Cell index={index} />
        )}
      </div>
      {compare && canCompare && (
        <>
          <div
            className="frame original"
            style={{ clipPath: "inset(0 " + (100 - split) + "% 0 0)" }}
          >
            {original}
          </div>
          <span className="divider" style={{ left: split + "%" }}>
            <span>‹ ›</span>
          </span>
          <input
            className="split"
            autoFocus
            aria-label="Original photo coverage"
            type="range"
            value={split}
            onChange={(e) => setSplit(+e.target.value)}
          />
        </>
      )}
      <span className="caption">
        {studio
          ? result
            ? "Your result"
            : photo
              ? "Your photo"
              : "Sample model"
          : "Illustrated preview"}
      </span>
      <div className="tools">
        {canCompare && (
          <button
            aria-pressed={compare}
            onClick={() => {
              setCompare(!compare);
              setSplit(50);
            }}
          >
            <Icon name={compare ? "close" : "compare"} />
            {compare ? "Close comparison" : "Compare"}
          </button>
        )}
        {result && (
          <a href={result} download="diffusefit.png">
            <Icon name="download" />
            Save
          </a>
        )}
      </div>
    </section>
  );
}

function Upload({
  label,
  src,
  onChange,
  onError,
}: {
  label: string;
  src: string;
  onChange: (file: File | null) => void;
  onError: (error: string) => void;
}) {
  return (
    <div className="upload">
      <label>
        {src ? <img src={src} alt="" /> : <Icon name="upload" />}
        {label}
        <input
          type="file"
          accept="image/png,image/jpeg"
          aria-label={label}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            if (
              !["image/jpeg", "image/png"].includes(file.type) ||
              file.size > 10 * 1024 * 1024
            ) {
              onError("Choose a JPG or PNG up to 10 MB.");
              return;
            }
            const test = new Image();
            test.src = URL.createObjectURL(file);
            try {
              await test.decode();
              onChange(file);
            } catch {
              onError("This photo could not be opened. Choose another.");
            } finally {
              URL.revokeObjectURL(test.src);
            }
          }}
        />
      </label>
      {src && (
        <button
          type="button"
          aria-label={"Remove " + label}
          onClick={() => onChange(null)}
        >
          <Icon name="close" />
        </button>
      )}
    </div>
  );
}

export default function FittingRoom() {
  const [studio, setStudio] = useState(false);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    setOffline(location.protocol === "file:");
  }, []);
  const [index, setIndex] = useState(0);
  const [person, setPerson] = useState<File | null>(null);
  const [garment, setGarment] = useState<File | null>(null);
  const [result, setResult] = useState<Blob | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState("upper_body");
  const about = useRef<HTMLDialogElement>(null);
  const job = useRef<AbortController | null>(null);
  const personUrl = usePhoto(person),
    garmentUrl = usePhoto(garment),
    resultUrl = usePhoto(result);
  const look = looks[index];

  function clear() {
    setResult(null);
    setError("");
  }
  function choose(i: number) {
    clear();
    setIndex((i + looks.length) % looks.length);
    setGarment(null);
    setCategory("upper_body");
  }
  function switchMode(next: boolean) {
    if (next === studio) return;
    job.current?.abort();
    setStudio(next);
    clear();
  }

  async function generate(form: HTMLFormElement) {
    if (offline) return;
    const data = new FormData(form);
    const controller = new AbortController();
    job.current = controller;
    clear();
    setBusy(true);
    const timeout = window.setTimeout(
      () => controller.abort("timeout"),
      300000,
    );
    try {
      data.set(
        "imgs",
        person ?? (await sample(1, 0)),
        person?.name || "model.png",
      );
      data.set(
        "garm_img",
        garment ?? (await sample(index, 1)),
        garment?.name || "garment.png",
      );
      const output = await tryOn(data, controller.signal);
      if (!controller.signal.aborted) setResult(output);
    } catch (err) {
      if (controller.signal.reason === "timeout")
        setError("The model took over five minutes. Try fewer steps.");
      else if (!controller.signal.aborted)
        setError(
          err instanceof TypeError
            ? "Cannot reach the model. Start the DiffuseFit API or switch to Lookbook for instant previews."
            : err instanceof Error
              ? err.message
              : "Try-on failed.",
        );
    } finally {
      window.clearTimeout(timeout);
      job.current = null;
      setBusy(false);
    }
  }

  return (
    <>
      <header>
        <button
          className="brand"
          onClick={() => switchMode(false)}
          aria-label="DiffuseFit home"
        >
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <path
              fill="currentColor"
              fillRule="evenodd"
              d="M0 35 12 5h8L8 35zm10 0L22 5h4a11 11 0 0 1 11 15A22 22 0 0 1 17 35zm11-7q7-2 9-9 1-5-3-6z"
            />
          </svg>
          DiffuseFit
        </button>
        <nav aria-label="View">
          <button aria-pressed={!studio} onClick={() => switchMode(false)}>
            Lookbook
          </button>
          <button aria-pressed={studio} onClick={() => switchMode(true)}>
            Fitting room
          </button>
        </nav>
        <button className="about" onClick={() => about.current?.showModal()}>
          How it works <Icon name="plus" />
        </button>
      </header>
      <main>
        <Viewer
          key={String(studio) + index + resultUrl + personUrl}
          index={index}
          studio={studio}
          photo={studio ? personUrl : ""}
          result={studio ? resultUrl : ""}
        />
        {!studio ? (
          <section className="catalogue">
            <div className="stage">
              <button
                className="round"
                aria-label="Previous look"
                onClick={() => choose(index - 1)}
              >
                <Icon name="left" />
              </button>
              <div className="piece" key={index}>
                <Cell index={index} product />
              </div>
              <button
                className="round"
                aria-label="Next look"
                onClick={() => choose(index + 1)}
              >
                <Icon name="right" />
              </button>
            </div>
            <div className="details">
              <div className="description" aria-live="polite">
                <h1>{look.name}</h1>
                <p>
                  <i style={{ background: look.hex }} />
                  {look.colour}
                </p>
              </div>
              <Wardrobe index={index} choose={choose} />
            </div>
            <button className="primary" onClick={() => switchMode(true)}>
              Try on your photo <Icon name="right" />
            </button>
          </section>
        ) : (
          <form
            className="studio"
            onSubmit={(e) => {
              e.preventDefault();
              generate(e.currentTarget);
            }}
          >
            <h1>Fitting room</h1>
            <p>
              Use the sample model or add a front-facing photo. Choose a garment
              to try on.
            </p>
            <fieldset disabled={busy} onChange={clear}>
              <div className="uploads">
                <Upload
                  label="Your photo"
                  src={personUrl}
                  onChange={(file) => {
                    clear();
                    setPerson(file);
                  }}
                  onError={setError}
                />
                <Upload
                  label="Garment"
                  src={garmentUrl}
                  onChange={(file) => {
                    clear();
                    setGarment(file);
                    setCategory("upper_body");
                  }}
                  onError={setError}
                />
              </div>
              <div className="selection">
                <Wardrobe index={garment ? -1 : index} choose={choose} />
                <span>{garment ? "Custom garment" : look.name}</span>
              </div>
              <div className="pair">
                <label>
                  Garment type
                  <select
                    name="garment_category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="upper_body">Top</option>
                    <option value="lower_body">Bottom</option>
                    <option value="dresses">Dress</option>
                  </select>
                </label>
                <label>
                  Sleeves
                  <select
                    name="arm_width"
                    key={garment ? "own" : index}
                    defaultValue={garment ? "dc" : look.sleeve}
                    disabled={category === "lower_body"}
                  >
                    <option value="dc">Short</option>
                    <option value="hd">Long</option>
                  </select>
                </label>
              </div>
              <details>
                <summary>Advanced settings</summary>
                <label>
                  Description
                  <input
                    name="prompt_text"
                    placeholder="Optional styling notes"
                    maxLength={500}
                  />
                </label>
                <div className="pair">
                  <label>
                    Steps
                    <input
                      type="number"
                      name="denoise_steps"
                      min="20"
                      max="100"
                      defaultValue="30"
                      required
                    />
                  </label>
                  <label>
                    Seed (−1 for random)
                    <input
                      type="number"
                      name="seed"
                      min="-1"
                      max="2147483647"
                      defaultValue="-1"
                      required
                    />
                  </label>
                </div>
              </details>
            </fieldset>
            {offline ? (
              <p className="notice">
                Offline preview. Photos stay in this window. Open the Next.js
                app with the model server running to generate a new image.
              </p>
            ) : (
              <p className="notice">
                Generate sends both photos to <code>{api}</code>. JPG or PNG, up
                to 10 MB each.
              </p>
            )}
            {error && <p role="alert">{error}</p>}
            {offline ? (
              <button
                type="button"
                className="primary"
                onClick={() => switchMode(false)}
              >
                Back to lookbook <Icon name="right" />
              </button>
            ) : (
              <button className="primary" disabled={busy}>
                {busy ? "Generating…" : "Generate try-on"}
                <Icon name="right" />
              </button>
            )}
            {busy && (
              <button
                type="button"
                className="cancel"
                onClick={() => job.current?.abort()}
              >
                Stop waiting
              </button>
            )}
          </form>
        )}
      </main>
      <dialog ref={about} aria-labelledby="help">
        <button
          className="round"
          aria-label="Close"
          onClick={() => about.current?.close()}
        >
          <Icon name="close" />
        </button>
        <h2 id="help">How it works</h2>
        <p>
          The lookbook uses three AI illustrations made for this demo. Select a
          garment, then drag the comparison line to see what changes. These
          images were made separately from the try-on model.
        </p>
        <p>
          In the fitting room, choose a well-lit portrait and a garment against
          a plain background. Keep the whole outfit in frame. A vertical 3∶4
          photo works best.
        </p>
        <p>
          Generate sends the photos to the configured IDM-VTON server. It maps
          the pose, masks the clothing and draws the new look. The result is a
          visual estimate and cannot predict sizing.
        </p>
        <a
          href="https://github.com/Deeptanshuu/Virtual-Try-On"
          target="_blank"
          rel="noreferrer"
        >
          Project on GitHub <Icon name="external" />
        </a>
      </dialog>
    </>
  );
}
