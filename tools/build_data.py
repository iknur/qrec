"""Build the Quran data files used by the app.

For every ayah (Hafs 'an 'Asim) this produces:
  u  - Uthmani text (Tanzil, via quran-transcript)
  i  - Imla'i text with diacritics (for comparing with Whisper output)
  p  - reference phonetic script (Quran Phonetic Script, spaces removed),
       the same alphabet that the Muaalem phoneme model outputs
  w  - start index in `p` of every Uthmani word
  r  - tajweed rules: [ph_start, ph_end, uth_start, uth_end, rule_id]
       (phonetic indices are in the space-less `p`, Uthmani indices in `u`)

Usage:  python tools/build_data.py [out_dir]
Requires:  pip install quran-transcript
"""

import json
import os
import sys

from quran_transcript import Aya, MoshafAttributes, quran_phonetizer
from quran_transcript.phonetics.tajweed_rulses import TajweedRuleType

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    os.path.dirname(__file__), "..", "data"
)

# Hafs, murattal, defaults of quran-transcript (madd munfasil/muttasil 4,
# madd 'arid 4). The app accepts the other valid lengths when checking.
MOSHAF = MoshafAttributes(
    rewaya="hafs",
    madd_monfasel_len=4,
    madd_mottasel_len=4,
    madd_mottasel_waqf=4,
    madd_aared_len=4,
)


def build_ayah(uthmani: str, sura: int) -> dict:
    out = quran_phonetizer(uthmani, MOSHAF, remove_spaces=False, sura_idx=sura)
    spaced = out.phonemes
    mp = out.mappings
    ph_to_uth = mp.ph_to_uth  # len(spaced) + 1

    # map spaced index -> spaceless index
    sp2nl = []
    nl = 0
    p = []
    for ch in spaced:
        sp2nl.append(nl)
        if ch != " ":
            p.append(ch)
            nl += 1
    sp2nl.append(nl)
    p = "".join(p)

    # word index of each uthmani character
    uth_word = []
    w = 0
    for ch in uthmani:
        uth_word.append(w)
        if ch == " ":
            w += 1
    uth_word.append(w)
    n_words = w + 1

    # word of every (space-less) phoneme
    ph_word = []
    for k, ch in enumerate(spaced):
        if ch == " ":
            continue
        u = min(ph_to_uth[k], len(uthmani))
        ph_word.append(uth_word[u])
    # enforce monotonic
    for k in range(1, len(ph_word)):
        if ph_word[k] < ph_word[k - 1]:
            ph_word[k] = ph_word[k - 1]

    starts = []
    for wi in range(n_words):
        # first phoneme belonging to word wi (or next word's start if none)
        s = next((k for k, x in enumerate(ph_word) if x >= wi), len(p))
        starts.append(s)

    rules = []
    for metas in mp.ph_to_taj_rule_metas:
        for me in metas:
            ps, pe = me.pivot
            us, ue = me.uth_pivot
            rules.append([sp2nl[ps], sp2nl[pe], us, ue, int(me.rule_type)])
    rules.sort()
    return {"p": p, "w": starts, "r": rules}


def main():
    qdir = os.path.join(OUT, "quran")
    os.makedirs(qdir, exist_ok=True)
    index = []
    search = []
    for s in range(1, 115):
        first = Aya(s, 1).get()
        n = first.num_ayat_in_sura
        ayat = []
        for a in range(1, n + 1):
            info = Aya(s, a).get()
            d = build_ayah(info.uthmani, s)
            d = {"u": info.uthmani, "i": info.imlaey, **d}
            ayat.append(d)
            search.append(info.imlaey)
        with open(os.path.join(qdir, f"{s:03d}.json"), "w", encoding="utf-8") as f:
            json.dump({"s": s, "a": ayat}, f, ensure_ascii=False, separators=(",", ":"))
        index.append({"n": s, "ar": first.sura_name, "c": n})
        print(s, first.sura_name, n, flush=True)

    # basmala (used before surahs other than 1 and 9)
    bas = build_ayah(Aya(1, 1).get().uthmani, 1)
    bas = {"u": Aya(1, 1).get().uthmani, "i": Aya(1, 1).get().imlaey, **bas}

    with open(os.path.join(OUT, "surahs.json"), "w", encoding="utf-8") as f:
        json.dump(
            {
                "surahs": index,
                "basmala": bas,
                "rules": {t.name: int(t) for t in TajweedRuleType},
            },
            f,
            ensure_ascii=False,
            separators=(",", ":"),
        )
    with open(os.path.join(OUT, "search.json"), "w", encoding="utf-8") as f:
        json.dump(search, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
