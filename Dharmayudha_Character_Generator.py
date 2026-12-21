#!/usr/bin/env python3
"""Standalone Kaggle character generation script converted from the companion notebook.
Enable Internet and a free GPU. Edit CONFIG before running.
No inference has been executed by the author; Rama quality approval is pending.
"""

# Edit these settings, or call main({...}) from a single Kaggle code cell.
CONFIG = {'INPUT_ROOT': '/kaggle/input/character-references',
 'RAMA_IMAGE': '',
 'BACKEND': 'auto',
 'GPU_INDEX': None,
 'TEXTURE_SIZE': 1024,
 'SEED': 42,
 'SIMPLIFY': 0.5,
 'TIMEOUT_SECONDS': 7200,
 'RESTORE_FROM': '',
 'RUN_FULL_ROSTER': False,
 'RAMA_APPROVAL': '',
 'APPROVED_RAMA_SHA256': '',
 'ROSTER_CSV': ''}


def main(config=None):
    """Generate Rama by default; a 43-character run requires explicit approval."""
    config = {**CONFIG, **(config or {})}

    # # Dharmayudha Character Generator
    # **Rama first · Microsoft TRELLIS 1 · Stable Fast 3D fallback · no paid APIs**
    # 
    # In Kaggle: import this notebook, enable **Internet** and a **free GPU accelerator**, then attach your reference-image dataset. GPU availability, quota and session duration are controlled by Kaggle; this notebook cannot guarantee free capacity. Never enable a paid service for this workflow.
    # 
    # The notebook installs isolated Python 3.10 environments, PyTorch 2.4.0/cu121 and CUDA build tools without replacing Kaggle's kernel packages. Native-extension compilation and model downloads can take substantial time/disk. A compatible NVIDIA driver (Linux >=525.60.13) is required. One GPU is selected; two T4s do **not** become one 32 GB device. TRELLIS uses xformers for T4 compatibility, with native sparse convolution. Under 16 GB free VRAM it selects SF3D (~6 GB at default 1024 textures). These are estimates, not memory guarantees.
    # 
    # **Before Run All:** set INPUT_ROOT below, or RAMA_IMAGE explicitly. Use a full-body, uncropped reference with separated limbs, visible costume, weapons and ornaments. This version uses **one primary image per character**, not multi-view fusion. Models infer unseen surfaces; fine ornaments, hands and weapons need visual inspection. Output meshes are textured, not rigged or guaranteed game-ready.
    # 
    # SF3D weights are gated: accept the [model terms](https://huggingface.co/stabilityai/stable-fast-3d), obtain free access and add a Kaggle Secret named **HF_TOKEN** (read access). This token is only sent to Hugging Face by the model library, never printed. Review both model licenses for your intended game use. TRELLIS downloads public weights without a token.
    # 
    # **Initial scope:** Rama only. No 43-character names are invented. After reviewing Rama in a GLB viewer, create a 43-row roster CSV and explicitly enable the approval controls below. Save/download outputs before a session expires. For a new Kaggle session, attach prior outputs as a dataset and set RESTORE_FROM.
    # 
    # **Validation status:** code authored against the upstream inference APIs; no GPU inference has been executed by the author in this task. Rama quality approval is pending.

    from pathlib import Path
    import os, sys, json, subprocess, shutil, hashlib, struct, time, csv, traceback, zipfile
    try:
        from IPython.display import display, FileLink
    except ImportError:
        # Terminal execution still reports paths for Kaggle's Output panel.
        def display(value):
            print(value)
        def FileLink(path):
            return str(path)

    WORK = Path("/kaggle/working")
    WORK.mkdir(parents=True, exist_ok=True)
    OUT = WORK / "characters"
    OUT.mkdir(exist_ok=True)
    TOOLS = WORK / ".dharmayudha"
    TOOLS.mkdir(exist_ok=True)

    # EDIT: attached Kaggle Dataset containing the actual character references.
    INPUT_ROOT = Path(config['INPUT_ROOT'])
    RAMA_IMAGE = config['RAMA_IMAGE']
    BACKEND = config['BACKEND']
    GPU_INDEX = config['GPU_INDEX']
    TEXTURE_SIZE = config['TEXTURE_SIZE']
    SEED = config['SEED']
    SIMPLIFY = config['SIMPLIFY']
    TIMEOUT_SECONDS = config['TIMEOUT_SECONDS']
    RESTORE_FROM = config['RESTORE_FROM']

    # Human approval is deliberately required. Leave these defaults for the first run.
    RUN_FULL_ROSTER = config['RUN_FULL_ROSTER']
    RAMA_APPROVAL = config['RAMA_APPROVAL']
    APPROVED_RAMA_SHA256 = config['APPROVED_RAMA_SHA256']
    ROSTER_CSV = config['ROSTER_CSV']
    # Relative CSV image paths are resolved against INPUT_ROOT.

    assert BACKEND in {"auto", "trellis", "sf3d"}
    assert TEXTURE_SIZE in {512, 1024, 2048}
    assert 0 <= SIMPLIFY < 1
    print("Kernel Python:", sys.version)
    print("Output:", OUT)


    # ## Detect hardware and validate inputs
    # Only the selected device's **free** VRAM counts. Input and approval checks run before dependency installation. Use a unique Rama image, or set RAMA_IMAGE to remove ambiguity.

    def capture(args, **kwargs):
        return subprocess.check_output([str(x) for x in args], text=True, **kwargs).strip()

    try:
        rows = capture(["nvidia-smi", "--query-gpu=index,name,memory.total,memory.free,driver_version",
                        "--format=csv,noheader,nounits"]).splitlines()
    except Exception as exc:
        raise RuntimeError("Enable a Kaggle GPU accelerator and restart; NVIDIA GPU/driver unavailable.") from exc
    gpus = []
    for row in rows:
        idx, name, total, free, driver = [x.strip() for x in row.split(",")]
        gpus.append(dict(index=int(idx), name=name, total_mib=int(total), free_mib=int(free), driver=driver))
    print(json.dumps(gpus, indent=2))
    gpu = max(gpus, key=lambda x: x["free_mib"]) if GPU_INDEX is None else next(
        (x for x in gpus if x["index"] == GPU_INDEX), None)
    if gpu is None:
        raise ValueError("GPU_INDEX is not an available physical GPU.")
    if tuple(map(int, gpu["driver"].split("."))) < (525, 60, 13):
        raise RuntimeError("Driver too old for CUDA 12.1. Choose another Kaggle GPU runtime.")
    if gpu["free_mib"] < 6500:
        raise RuntimeError("At least ~6.5 GB free on one GPU is required for this workflow.")
    print("Selected GPU:", gpu)
    if shutil.which("nvcc"):
        print(capture(["nvcc", "--version"]))
    else:
        print("No host nvcc; an isolated CUDA 12.1 toolkit will be installed.")
    if shutil.disk_usage(WORK).free < 22 * 1024**3:
        raise RuntimeError("Allow at least 22 GiB free disk for build tools, environments and weights.")

    def glb_info(path):
        # Check GLB 2.0 container, geometry, and embedded base-color texture.
        path = Path(path)
        with path.open("rb") as f:
            magic, version, length = struct.unpack("<4sII", f.read(12))
            if magic != b"glTF" or version != 2 or length != path.stat().st_size:
                raise ValueError("Invalid or incomplete GLB: " + str(path))
            n, kind = struct.unpack("<II", f.read(8))
            if kind != 0x4E4F534A or n > length - 20:
                raise ValueError("Invalid GLB JSON chunk")
            doc = json.loads(f.read(n).decode("utf-8"))
        if not any(m.get("primitives") for m in doc.get("meshes", [])):
            raise ValueError("GLB has no geometry")
        if not any("baseColorTexture" in m.get("pbrMetallicRoughness", {}) for m in doc.get("materials", [])):
            raise ValueError("GLB has no base-color texture")
        if not doc.get("images") or any("uri" in x for x in doc["images"]):
            raise ValueError("Expected standalone embedded GLB textures")
        return {"bytes": length, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}

    if RESTORE_FROM:
        src = Path(RESTORE_FROM)
        if not src.is_dir() or src.resolve() == OUT.resolve():
            raise ValueError("RESTORE_FROM must be a different existing characters directory")
        # Copy only completed model + metadata pairs. Never overwrite current outputs.
        for item in src.glob("*.glb"):
            meta = item.with_suffix(".json")
            if meta.exists() and not (OUT / item.name).exists():
                glb_info(item)
                shutil.copy2(item, OUT / item.name)
                shutil.copy2(meta, OUT / meta.name)

    def image_path(value):
        p = Path(value)
        p = p if p.is_absolute() else INPUT_ROOT / p
        if not p.is_file() or p.suffix.lower() not in {".png", ".jpg", ".jpeg", ".webp"}:
            raise ValueError("Missing/unsupported reference image: " + str(p))
        return p.resolve()

    if RUN_FULL_ROSTER:
        if RAMA_APPROVAL != "I approve Rama quality":
            raise RuntimeError("Full roster blocked: explicitly approve Rama quality first.")
        rama = OUT / "Rama.glb"
        if not rama.exists() or glb_info(rama)["sha256"] != APPROVED_RAMA_SHA256:
            raise RuntimeError("Full roster blocked: approved Rama GLB hash does not match.")
        if not ROSTER_CSV:
            raise ValueError("Supply the real 43-character roster CSV.")
        with open(ROSTER_CSV, newline="", encoding="utf-8-sig") as f:
            roster = list(csv.DictReader(f))
        if len(roster) != 43 or any("name" not in r or "image" not in r for r in roster):
            raise ValueError("CSV must contain name,image columns and exactly 43 rows.")
        names = [r["name"].strip() for r in roster]
        if len({n.casefold() for n in names}) != 43 or "Rama" not in names:
            raise ValueError("Require 43 unique names including exactly Rama.")
        import re
        if any(not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,79}", n) for n in names):
            raise ValueError("Names must use only ASCII letters, digits, underscore or hyphen.")
        jobs = [(n, image_path(r["image"])) for n, r in zip(names, roster)]
    else:
        if RAMA_IMAGE:
            p = image_path(RAMA_IMAGE)
        else:
            candidates = sorted(p for p in INPUT_ROOT.rglob("*") if p.is_file()
                                and p.stem.casefold() == "rama"
                                and p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"})
            if len(candidates) != 1:
                raise ValueError("Set RAMA_IMAGE to your reference. Expected one Rama image, found "
                                 + str(len(candidates)))
            p = image_path(str(candidates[0].resolve()))
        jobs = [("Rama", p)]
    print("Validated generation queue:", [n for n, _ in jobs])


    # ## Automatic dependency setup and inference workers
    # Both backends run in separate processes and environments, releasing GPU memory on exit. Setup happens only when a backend is needed; failures from TRELLIS trigger SF3D in auto mode. CUDA toolkit downloads are large. Setup markers are written only after imports and a CUDA tensor operation succeed. If packages change, remove that backend's `.ready` marker to rebuild. Logs live under `/kaggle/working/.dharmayudha/logs`.
    # 
    # Pinned source snapshots are recorded below. Transitive packages, extension repositories and model downloads may still change upstream; setup errors are surfaced rather than claiming universal future compatibility. The notebook uses no paid API and does not start training.

    import urllib.request, tarfile
    LOGS = TOOLS / "logs"
    LOGS.mkdir(exist_ok=True)
    BASE_ENV = os.environ.copy()
    BASE_ENV.update(CUDA_VISIBLE_DEVICES=str(gpu["index"]), MAX_JOBS="2",
                    ATTN_BACKEND="xformers", SPCONV_ALGO="native",
                    HF_HOME=str(TOOLS / "hf"), PIP_DISABLE_PIP_VERSION_CHECK="1")
    # Secret stays out of cells and logs.
    try:
        from kaggle_secrets import UserSecretsClient
        token = UserSecretsClient().get_secret("HF_TOKEN")
        if token:
            BASE_ENV["HF_TOKEN"] = token
    except Exception:
        pass

    def command(args, cwd=None, env=None, log_name="setup"):
        logfile = LOGS / (log_name + ".log")
        print("Running", Path(str(args[0])).name, "— log:", logfile.name, flush=True)
        with logfile.open("a") as log:
            log.write("\nCOMMAND " + " ".join(map(str, args)) + "\n")
            log.flush()
            try:
                proc = subprocess.run(list(map(str, args)), cwd=cwd, env=env or BASE_ENV,
                                      stdout=log, stderr=subprocess.STDOUT,
                                      timeout=TIMEOUT_SECONDS)
            except subprocess.TimeoutExpired as exc:
                raise RuntimeError("Timed out; inspect " + str(logfile)) from exc
        if proc.returncode:
            # Logs may include library diagnostics; do not print secrets or raw environment.
            raise RuntimeError(f"Command failed (exit {proc.returncode}); inspect {logfile}")

    def clone(url, dest, ref=None):
        if not (dest / ".git").exists():
            command(["git", "clone", "--recursive", url, dest])
        if ref:
            command(["git", "checkout", ref], cwd=dest)
        command(["git", "submodule", "update", "--init", "--recursive"], cwd=dest)

    MAMBA = TOOLS / "bin/micromamba"
    def bootstrap():
        if MAMBA.exists():
            return
        archive = TOOLS / "micromamba.tar.bz2"
        urllib.request.urlretrieve("https://micro.mamba.pm/api/micromamba/linux-64/latest", archive)
        # Extract only the expected executable, avoiding arbitrary archive paths.
        with tarfile.open(archive) as tar:
            member = tar.getmember("bin/micromamba")
            MAMBA.parent.mkdir(exist_ok=True)
            MAMBA.write_bytes(tar.extractfile(member).read())
        MAMBA.chmod(0o755)

    REVISIONS = {
        "trellis": "193e0502b5cb3eb5997ec457d5340e95d09b158e",
        "sf3d": "ff21fc491b4dc5314bf6734c7c0dabd86b5f5bb2",
    }
    ENVS = {}
    def ensure_backend(kind):
        if kind in ENVS:
            return ENVS[kind]
        bootstrap()
        prefix = TOOLS / ("env-" + kind)
        py = prefix / "bin/python"
        env = BASE_ENV.copy()
        env.update(CUDA_HOME=str(prefix), CUDA_PATH=str(prefix),
                   PATH=str(prefix / "bin") + ":" + BASE_ENV.get("PATH", ""),
                   LD_LIBRARY_PATH=str(prefix / "lib") + ":" + BASE_ENV.get("LD_LIBRARY_PATH", ""),
                   MAMBA_ROOT_PREFIX=str(TOOLS / "mamba"))
        ready = prefix / ".ready"
        repo = TOOLS / ("TRELLIS" if kind == "trellis" else "stable-fast-3d")
        if not ready.exists():
            print("Preparing isolated Python 3.10 + CUDA 12.1:", kind, flush=True)
            command([MAMBA, "create", "-y", "-p", prefix, "-c", "nvidia", "-c", "conda-forge",
                     "python=3.10", "pip", "cuda-toolkit=12.1", "cuda-version=12.1"],
                    env=env, log_name=kind + "-install")
            def pip(*args):
                command([py, "-m", "pip", "install", *args], env=env, cwd=repo if repo.exists() else TOOLS,
                        log_name=kind + "-install")
            pip("setuptools==69.5.1", "wheel", "ninja", "packaging")
            pip("torch==2.4.0", "torchvision==0.19.0",
                "--index-url", "https://download.pytorch.org/whl/cu121")
            constraints = TOOLS / (kind + "-constraints.txt")
            constraints.write_text("torch==2.4.0\ntorchvision==0.19.0\nnumpy==1.26.4\nsetuptools==69.5.1\n")
            env["PIP_CONSTRAINT"] = str(constraints)
            if kind == "trellis":
                clone("https://github.com/microsoft/TRELLIS.git", repo, REVISIONS[kind])
                pip("numpy==1.26.4", "pillow", "imageio", "imageio-ffmpeg", "tqdm", "easydict",
                    "opencv-python-headless==4.10.0.84", "scipy", "rembg==2.0.57", "onnxruntime",
                    "trimesh==4.4.1", "open3d", "xatlas", "pyvista==0.44.2", "pymeshfix==0.17.0",
                    "igraph", "transformers==4.46.3", "huggingface-hub<1", "accelerate",
                    "git+https://github.com/EasternJournalist/utils3d.git@9a4eb15e4021b67b12c460c7057d642626897ec8")
                pip("xformers==0.0.27.post2", "--index-url", "https://download.pytorch.org/whl/cu121")
                pip("spconv-cu120")
                pip("kaolin==0.17.0", "-f",
                    "https://nvidia-kaolin.s3.us-east-2.amazonaws.com/torch-2.4.0_cu121.html")
                for name, url, sub in [
                    ("nvdiffrast", "https://github.com/NVlabs/nvdiffrast.git", ""),
                    ("diffoctreerast", "https://github.com/JeffreyXiang/diffoctreerast.git", ""),
                    ("mip-splatting", "https://github.com/autonomousvision/mip-splatting.git",
                     "submodules/diff-gaussian-rasterization")]:
                    dest = TOOLS / name
                    clone(url, dest)
                    pip("--no-build-isolation", str(dest / sub))
                pip("--no-build-isolation", str(repo / "extensions/vox2seq"))
                smoke = ("import torch, xformers.ops, spconv.pytorch, kaolin; "
                         "from trellis.pipelines import TrellisImageTo3DPipeline; "
                         "from trellis.utils import postprocessing_utils; "
                         "assert torch.cuda.is_available(); print(torch.ones(1,device='cuda'))")
            else:
                clone("https://github.com/Stability-AI/stable-fast-3d.git", repo, REVISIONS[kind])
                # Includes native texture_baker and uv_unwrapper builds from the official repository.
                pip("--no-build-isolation", "-r", str(repo / "requirements.txt"))
                smoke = ("import torch; from sf3d.system import SF3D; "
                         "assert torch.cuda.is_available(); print(torch.ones(1,device='cuda'))")
            command([py, "-c", smoke], cwd=repo, env=env, log_name=kind + "-smoke")
            command([py, "-m", "pip", "freeze"], env=env, log_name=kind + "-packages")
            ready.write_text(REVISIONS[kind])
        command([py, "-c",
                 "import sys,torch; assert sys.version_info[:2]==(3,10); "
                 "assert torch.cuda.is_available(); "
                 "print('Worker:',sys.version,torch.__version__,torch.version.cuda,torch.cuda.get_device_name(0)); "
                 "print('Capability:',torch.cuda.get_device_capability(0)); "
                 "print('Free/total bytes:',torch.cuda.mem_get_info())"],
                cwd=repo, env=env, log_name=kind + "-hardware")
        ENVS[kind] = (py, repo, env)
        return ENVS[kind]

    WORKER = TOOLS / "generate_one.py"
    WORKER.write_text(__import__('textwrap').dedent(r'''
    import os, sys, json, random
    from pathlib import Path
    import numpy as np
    import torch
    from PIL import Image, ImageOps
    kind, source, target, settings = sys.argv[1:]
    cfg = json.loads(settings)
    random.seed(cfg["seed"])
    np.random.seed(cfg["seed"])
    torch.manual_seed(cfg["seed"])
    image = ImageOps.exif_transpose(Image.open(source)).convert("RGBA")
    if image.width < 256 or image.height < 256:
        print("Warning: reference below 256px; details may be poor.", flush=True)
    if kind == "trellis":
        from trellis.pipelines import TrellisImageTo3DPipeline
        from trellis.utils import postprocessing_utils
        pipeline = TrellisImageTo3DPipeline.from_pretrained("microsoft/TRELLIS-image-large")
        pipeline.cuda()
        print("TRELLIS: generating geometry and appearance", flush=True)
        with torch.no_grad():
            outputs = pipeline.run(image, seed=cfg["seed"],
                sparse_structure_sampler_params={"steps": 12, "cfg_strength": 7.5},
                slat_sampler_params={"steps": 12, "cfg_strength": 3})
        # Texture baking optimizes texture values: do NOT wrap this call in no_grad.
        print("TRELLIS: baking textured GLB", flush=True)
        mesh = postprocessing_utils.to_glb(outputs["gaussian"][0], outputs["mesh"][0],
            simplify=cfg["simplify"], texture_size=cfg["texture"], fill_holes=True)
    else:
        import rembg
        from sf3d.system import SF3D
        from sf3d.utils import remove_background, resize_foreground
        model = SF3D.from_pretrained("stabilityai/stable-fast-3d",
            config_name="config.yaml", weight_name="model.safetensors").to("cuda").eval()
        image = resize_foreground(remove_background(image, rembg.new_session()), 0.85)
        print("SF3D: generating mesh and baking textures", flush=True)
        # T4 does not support bfloat16; float32 avoids the upstream CLI's unconditional bf16.
        with torch.no_grad():
            mesh, _ = model.run_image(image, bake_resolution=cfg["texture"],
                                      remesh="none", vertex_count=-1)
    mesh.export(target, file_type="glb")
    print("Peak CUDA memory MiB:", torch.cuda.max_memory_allocated() / 1024**2, flush=True)
    '''))
    print("Installer and workers ready. Dependencies install on first generation.")


    # ## Generate Rama (or the explicitly approved roster)
    # Completed exports are skipped only if the GLB validates and its metadata matches the reference image hash, generation settings, source revision and GLB hash. New exports use temporary files and atomic replacement. One character runs at a time. Errors are recorded per backend; the remaining approved batch can continue. Any failed Rama run stops at Rama. SF3D fallback has different quality and must also be reviewed.
    # 
    # If generation fails: open the linked log. CUDA OOM → free the selected device or lower texture size / select SF3D. HTTP 401/403 from Hugging Face → accept SF3D access terms and attach HF_TOKEN. Download errors → enable Internet and retry. Compiler/import errors → inspect install logs; do not repeatedly run with a broken environment. A timeout means that attempt was terminated. Rerunning retries failed jobs and preserves matching completed assets.

    SETTINGS = {"seed": SEED, "texture": TEXTURE_SIZE, "simplify": SIMPLIFY}
    def fingerprint(image):
        return {"image_sha256": hashlib.sha256(image.read_bytes()).hexdigest(),
                "settings": SETTINGS, "requested_backend": BACKEND,
                "revisions": REVISIONS}

    def completed(name, image):
        glb, meta = OUT / (name + ".glb"), OUT / (name + ".json")
        try:
            record = json.loads(meta.read_text())
            return (record["fingerprint"] == fingerprint(image)
                    and record["asset"] == glb_info(glb)
                    and record["status"] == "complete")
        except (OSError, ValueError, KeyError, struct.error):
            return False

    def make_zip():
        assets = sorted(OUT.glob("*.glb"))
        if not assets:
            print("No completed GLBs to archive yet.")
            return
        archive = WORK / "Dharmayudha_Characters.zip"
        temporary = WORK / "Dharmayudha_Characters.zip.tmp"
        with zipfile.ZipFile(temporary, "w", zipfile.ZIP_DEFLATED) as z:
            for glb in assets:
                meta = glb.with_suffix(".json")
                try:
                    record = json.loads(meta.read_text())
                    if record.get("status") != "complete" or record.get("asset") != glb_info(glb):
                        continue
                except Exception:
                    continue
                z.write(glb, "characters/" + glb.name)
                z.write(meta, "characters/" + meta.name)
            for report in OUT.glob("*-errors.json"):
                z.write(report, "characters/" + report.name)
        temporary.replace(archive)
        display(FileLink(str(archive)))
        print("Also download from Kaggle's Output panel:", archive.name)

    failures, successes, skipped = [], [], []
    try:
        for number, (name, image) in enumerate(jobs, 1):
            print(f"[{number}/{len(jobs)}] {name}", flush=True)
            if completed(name, image):
                skipped.append(name)
                print("Skipping verified completed export.")
                continue
            if RUN_FULL_ROSTER and name == "Rama":
                raise RuntimeError("Rama settings/reference changed. Re-test Rama alone and approve the new export.")
            order = ["trellis", "sf3d"] if BACKEND == "auto" else [BACKEND]
            if BACKEND == "auto" and gpu["free_mib"] < 16000:
                print("Less than 16 GB free on one device: using SF3D.")
                order = ["sf3d"]
            errors = []
            final = OUT / (name + ".glb")
            temp = OUT / (name + ".partial.glb")
            for kind in order:
                started = time.time()
                try:
                    print(f"{name}: preparing {kind}", flush=True)
                    py, repo, env = ensure_backend(kind)
                    # Python imports resolve against the official repository.
                    env = env.copy()
                    env["PYTHONPATH"] = str(repo)
                    temp.unlink(missing_ok=True)
                    log_name = name + "-" + kind
                    print("Generating; detailed stages/progress in:", LOGS / (log_name + ".log"), flush=True)
                    command([py, WORKER, kind, image, temp, json.dumps(SETTINGS)],
                            cwd=repo, env=env, log_name=log_name)
                    asset = glb_info(temp)
                    record = {"status": "complete", "name": name, "backend": kind,
                              "fingerprint": fingerprint(image), "asset": asset,
                              "seconds": round(time.time() - started, 1),
                              "gpu": gpu, "previous_attempt_errors": errors}
                    # Metadata is the completion marker; absence/mismatch forces a retry.
                    temp.replace(final)
                    meta_tmp = OUT / (name + ".json.tmp")
                    meta_tmp.write_text(json.dumps(record, indent=2))
                    meta_tmp.replace(OUT / (name + ".json"))
                    (OUT / (name + "-errors.json")).unlink(missing_ok=True)
                    successes.append(name)
                    print("COMPLETE:", final.name, "backend:", kind, "SHA256:", asset["sha256"], flush=True)
                    display(FileLink(str(final)))
                    break
                except Exception as exc:
                    temp.unlink(missing_ok=True)
                    errors.append({"backend": kind, "error": str(exc),
                                   "seconds": round(time.time() - started, 1)})
                    print(f"{name}: {kind} failed: {exc}", flush=True)
                    print("SF3D access needs accepted model terms + HF_TOKEN; see setup notes.")
            else:
                failures.append(name)
                (OUT / (name + "-errors.json")).write_text(json.dumps(errors, indent=2))
                print("FAILED:", name, "— see logs and error report.")
            # Incremental ZIP preserves every successful character if later work fails.
            make_zip()
    finally:
        make_zip()
        print("Newly complete:", successes, "| Skipped:", skipped, "| Failed:", failures)
        for log in sorted(LOGS.glob("*.log")):
            display(FileLink(str(log)))

    if failures:
        raise RuntimeError("Generation incomplete: " + ", ".join(failures) + ". Fix the reported errors and rerun.")


    # ## Review Rama before authorizing the roster
    # Download `characters/Rama.glb` and inspect it in Blender or a trusted local GLB viewer: face, silhouette, hands, ornaments, bow, costume, textures, back surfaces, holes and polygon count. Generated unseen geometry may differ from the character design. A validated container is **not** visual quality approval.
    # 
    # To regenerate Rama with another reference/settings, keep RUN_FULL_ROSTER=False and rerun. The fingerprint invalidates the old completion marker. To approve, retain the reviewed GLB and its JSON, paste its SHA256 into APPROVED_RAMA_SHA256, set RAMA_APPROVAL to the exact phrase, provide the real CSV and set RUN_FULL_ROSTER=True. Rama must still match the reviewed settings/reference. The CSV must include Rama and 42 other unique characters.
    # 
    # Example CSV structure (replace with your actual roster; do not run this two-row example as a roster):
    # ```csv
    # name,image
    # Rama,Rama.png
    # YourNextCharacter,YourNextCharacter.png
    # ```
    # 
    # For a new session: attach the previous output dataset, set RESTORE_FROM to its `characters` directory, and rerun all cells. Install caches do not persist automatically across Kaggle sessions. Matching completed GLBs skip inference; failed, partial, changed or missing exports retry. ZIP includes verified models and metadata, excluding tokens and dependency caches.
    # 
    # Upstream references: [TRELLIS 1](https://github.com/microsoft/TRELLIS), [TRELLIS example](https://github.com/microsoft/TRELLIS/blob/193e0502b5cb3eb5997ec457d5340e95d09b158e/example.py), [SF3D](https://github.com/Stability-AI/stable-fast-3d), [SF3D model terms/access](https://huggingface.co/stabilityai/stable-fast-3d).


if __name__ == "__main__":
    main()
