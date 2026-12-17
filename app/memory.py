"""Memory layer.

Uses real Hindsight (hindsight-client) when HINDSIGHT_BASE_URL or
HINDSIGHT_API_KEY is set in .env; otherwise falls back to a local JSONL
memory log so the demo runs offline without any keys. All code paths are
identical for the app — only the backend store changes.

Every retain is also mirrored to the local log. The mirror is NOT a second
source of truth: it exists so the dashboard's retained-memory list and the
offline fallback stay consistent even if a Hindsight call fails mid-demo,
and so `reset` can clear local state instantly. When Hindsight is
configured, retain/recall/reflect/list all go to Hindsight first.
"""
import json
import os
import re
import threading
from datetime import datetime, timezone
from pathlib import Path

# Same VENDORLENS_DATA_DIR resolution as app.seed (env override, else ./data,
# else /tmp on read-only filesystems like Vercel functions).
def _default_data_dir() -> Path:
    override = os.getenv("VENDORLENS_DATA_DIR")
    if override:
        return Path(override)
    default = Path(__file__).resolve().parent.parent / "data"
    try:
        default.mkdir(parents=True, exist_ok=True)
        if os.access(default, os.W_OK):
            return default
    except OSError:
        pass
    return Path("/tmp/vendorlens-data")


DATA_DIR = _default_data_dir()
LOCAL_LOG = DATA_DIR / "memory_log.jsonl"
_lock = threading.Lock()

# Banks owned by this demo. `reset_all` deletes only these banks remotely.
DEMO_BANKS = [
    "vendor-shree-ganesh",
    "vendor-clouddesk",
    "vendor-royalcaterers",
    "vendor-newprint",
    "fraud-patterns-shared",
]


def _now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _results_texts(res):
    """Hindsight RecallResponse -> [result.text, ...] (SDK 1.x shape)."""
    results = getattr(res, "results", None)
    if results:
        texts = [getattr(r, "text", None) or getattr(r, "content", None) for r in results]
        return [t.strip() for t in texts if t and t.strip()]
    return []


def _items_texts(res):
    """Hindsight ListMemoryUnitsResponse -> [item.text, ...]."""
    items = getattr(res, "items", None) or getattr(res, "memories", None)
    if items:
        texts = [getattr(i, "text", None) or getattr(i, "content", None) for i in items]
        return [t.strip() for t in texts if t and t.strip()]
    return []


def _to_texts(obj, out=None, depth=0):
    """Last-resort generic extractor for unexpected response shapes."""
    if out is None:
        out = []
    if depth > 4 or len(out) > 40:
        return out
    if obj is None:
        return out
    if isinstance(obj, str):
        if obj.strip():
            out.append(obj.strip())
    elif isinstance(obj, dict):
        for key in ("content", "text", "memory", "result", "observation"):
            if key in obj:
                _to_texts(obj[key], out, depth + 1)
        if not out:
            for v in obj.values():
                _to_texts(v, out, depth + 1)
    elif isinstance(obj, (list, tuple)):
        for v in obj:
            _to_texts(v, out, depth + 1)
    else:
        for attr in ("content", "text", "memory", "result"):
            if hasattr(obj, attr):
                _to_texts(getattr(obj, attr), out, depth + 1)
        if not out and hasattr(obj, "__dict__"):
            for v in vars(obj).values():
                _to_texts(v, out, depth + 1)
    return out


class VendorMemory:
    def __init__(self):
        self._client = None
        self._mode = "local"
        self._ensured_banks = set()
        self._init_client()

    def _ensure_bank(self, bank_id):
        """Best-effort create_bank once per bank (cloud docs create first).

        Swallows 'already exists' and any other error — retain is the real
        test, and local fallback covers a failed remote call.
        """
        if bank_id in self._ensured_banks:
            return
        self._ensured_banks.add(bank_id)
        try:
            self._client.create_bank(bank_id=bank_id, name=bank_id)
        except Exception:
            pass

    def _init_client(self):
        base_url = os.getenv("HINDSIGHT_BASE_URL", "").strip()
        api_key = os.getenv("HINDSIGHT_API_KEY", "").strip()
        if not base_url and not api_key:
            return
        # A remote URL without a key can only fail auth — don't claim
        # "hindsight" mode. Keyless is fine for a localhost/Docker server.
        is_local = any(h in base_url for h in ("localhost", "127.0.0.1", "0.0.0.0", "192.168.", "10."))
        if base_url and not api_key and not is_local:
            return
        try:
            from hindsight_client import Hindsight
            url = base_url or "https://api.hindsight.ai"
            try:
                self._client = Hindsight(base_url=url, api_key=api_key or None, timeout=30.0)
            except TypeError:
                self._client = Hindsight(base_url=url)
            self._mode = "hindsight"
        except Exception:
            self._client = None
            self._mode = "local"

    @property
    def mode(self):
        return self._mode

    def _local_retain(self, bank_id, content):
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        event = {"ts": _now(), "bank_id": bank_id, "content": content}
        with _lock:
            with open(LOCAL_LOG, "a", encoding="utf-8") as f:
                f.write(json.dumps(event) + "\n")
        return event

    def _local_events(self, bank_id=None):
        if not LOCAL_LOG.exists():
            return []
        events = []
        for line in LOCAL_LOG.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                e = json.loads(line)
            except json.JSONDecodeError:
                continue
            if bank_id is None or e.get("bank_id") == bank_id:
                events.append(e)
        return events

    def reset_local(self):
        with _lock:
            if LOCAL_LOG.exists():
                LOCAL_LOG.unlink()

    def reset_all(self):
        """Clear demo memory locally and (best-effort) remotely.

        Remote banks are deleted and recreated by the subsequent seed
        retains, so judges always start from the same seeded state.
        Banks created at runtime (CSV-import vendors) are tracked in the
        local mirror, so they are deleted too instead of leaking remotely.
        """
        bank_ids = set(DEMO_BANKS)
        try:
            for e in self._local_events():
                bid = e.get("bank_id")
                if bid:
                    bank_ids.add(bid)
        except Exception:
            pass  # mirror read is best-effort; DEMO_BANKS still get reset
        self.reset_local()
        self._ensured_banks.clear()
        if self._client is not None:
            for bank_id in sorted(bank_ids):
                try:
                    self._client.delete_bank(bank_id=bank_id)
                except Exception:
                    pass  # bank may not exist yet / cloud lag — seed retains recreate

    def retain(self, bank_id, content):
        if self._client is not None:
            try:
                self._ensure_bank(bank_id)
                self._client.retain(bank_id=bank_id, content=content)
                self._local_retain(bank_id, content)  # mirror for UI list + fallback
                return {"mode": "hindsight", "bank_id": bank_id, "content": content}
            except Exception:
                pass
        self._local_retain(bank_id, content)
        return {"mode": "local", "bank_id": bank_id, "content": content}

    def recall(self, bank_id, query, limit=8):
        if self._client is not None:
            try:
                res = self._client.recall(bank_id=bank_id, query=query)
                texts = _results_texts(res) or _to_texts(res)
                if texts:
                    return texts[:limit]
            except Exception:
                pass
        tokens = [t for t in re.split(r"\W+", (query or "").lower()) if len(t) > 2]
        events = self._local_events(bank_id)
        scored = []
        for e in events:
            text = e["content"].lower()
            score = sum(1 for t in tokens if t in text)
            scored.append((score, e["ts"], e["content"]))
        scored.sort(key=lambda x: (x[0], x[1]), reverse=True)
        return [c for _, _, c in scored[:limit]]

    def reflect(self, bank_id, query):
        if self._client is not None:
            try:
                res = self._client.reflect(bank_id=bank_id, query=query)
                text = getattr(res, "text", None) or " ".join(_to_texts(res))
                if text and text.strip():
                    return text.strip()[:2000]
            except Exception:
                pass
        recalled = self.recall(bank_id, query, limit=6)
        if not recalled:
            return "No retained memory yet for this bank."
        return "Memory synthesis: " + " | ".join(recalled)

    def list_memories(self, bank_id, limit=30):
        if self._client is not None:
            try:
                res = self._client.list_memories(bank_id=bank_id, limit=limit)
                texts = _items_texts(res)
                if texts:
                    return [{"ts": _now(), "bank_id": bank_id, "content": t} for t in texts]
            except Exception:
                pass
        return self._local_events(bank_id)[-limit:]


_memory = None


def get_memory():
    global _memory
    if _memory is None:
        _memory = VendorMemory()
    return _memory
