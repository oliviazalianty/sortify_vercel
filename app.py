import csv
import io
import os
import threading
import time

from flask import Flask, Response, jsonify, render_template, request

# Vercel menyajikan file dari folder public/; Flask memakai folder yang sama saat lokal.
app = Flask(__name__, static_folder="public/static", static_url_path="/static")
app.json.sort_keys = False

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE_DIR, "data_nilai_mahasiswa_10000.csv")

COMPLEXITIES = [
    {"name": "Bubble Sort", "best": "O(n)", "average": "O(n²)", "worst": "O(n²)", "space": "O(1)"},
    {"name": "Selection Sort", "best": "O(n²)", "average": "O(n²)", "worst": "O(n²)", "space": "O(1)"},
    {"name": "Insertion Sort", "best": "O(n)", "average": "O(n²)", "worst": "O(n²)", "space": "O(1)"},
    {"name": "Merge Sort", "best": "O(n log n)", "average": "O(n log n)", "worst": "O(n log n)", "space": "O(n)"},
    {"name": "Quick Sort", "best": "O(n log n)", "average": "O(n log n)", "worst": "O(n²)", "space": "O(log n) rata-rata"},
]

def bubble_sort(data):
    arr = data.copy()
    n = len(arr)
    for i in range(n):
        swapped = False
        for j in range(n - i - 1):
            if arr[j]["Nilai"] > arr[j + 1]["Nilai"]:
                arr[j], arr[j + 1] = arr[j + 1], arr[j]
                swapped = True
        if not swapped:
            break
    return arr

def selection_sort(data):
    arr = data.copy()
    for i in range(len(arr)):
        minimum = i
        for j in range(i + 1, len(arr)):
            if arr[j]["Nilai"] < arr[minimum]["Nilai"]:
                minimum = j
        arr[i], arr[minimum] = arr[minimum], arr[i]
    return arr

def insertion_sort(data):
    arr = data.copy()
    for i in range(1, len(arr)):
        key = arr[i]
        j = i - 1
        while j >= 0 and arr[j]["Nilai"] > key["Nilai"]:
            arr[j + 1] = arr[j]
            j -= 1
        arr[j + 1] = key
    return arr

def merge_sort(data):
    if len(data) <= 1:
        return data.copy()
    mid = len(data) // 2
    left = merge_sort(data[:mid])
    right = merge_sort(data[mid:])
    result = []
    i = j = 0
    while i < len(left) and j < len(right):
        if left[i]["Nilai"] <= right[j]["Nilai"]:
            result.append(left[i])
            i += 1
        else:
            result.append(right[j])
            j += 1
    result.extend(left[i:])
    result.extend(right[j:])
    return result

def quick_sort(data):
    arr = data.copy()
    if len(arr) <= 1:
        return arr
    stack = [(0, len(arr) - 1)]
    while stack:
        low, high = stack.pop()
        if low >= high:
            continue
        pivot = arr[(low + high) // 2]["Nilai"]
        i, j = low, high
        while i <= j:
            while arr[i]["Nilai"] < pivot:
                i += 1
            while arr[j]["Nilai"] > pivot:
                j -= 1
            if i <= j:
                arr[i], arr[j] = arr[j], arr[i]
                i += 1
                j -= 1
        if low < j:
            stack.append((low, j))
        if i < high:
            stack.append((i, high))
    return arr

ALGORITHMS = {
    "Bubble Sort": bubble_sort,
    "Selection Sort": selection_sort,
    "Insertion Sort": insertion_sort,
    "Merge Sort": merge_sort,
    "Quick Sort": quick_sort,
}

def load_data():
    if not os.path.exists(DATA_FILE):
        return [], f"File {os.path.basename(DATA_FILE)} belum ditemukan."
    rows = []
    try:
        with open(DATA_FILE, "r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            required = {"NIM", "Nama", "Prodi", "Nilai"}
            if not required.issubset(set(reader.fieldnames or [])):
                return [], "Kolom CSV wajib: NIM, Nama, Prodi, Nilai."
            for row in reader:
                try:
                    rows.append({
                        "NIM": (row.get("NIM") or "").strip(),
                        "Nama": (row.get("Nama") or "").strip(),
                        "Prodi": (row.get("Prodi") or "").strip(),
                        "Nilai": float(row["Nilai"]),
                    })
                except (ValueError, TypeError, KeyError):
                    continue
        return rows, None
    except Exception as exc:
        return [], f"Gagal membaca CSV: {exc}"

DATA, DATA_ERROR = load_data()
PRODI = sorted({r["Prodi"] for r in DATA})

# Hasil pengurutan disimpan supaya algoritma lambat tidak diulang tiap pindah halaman.
SORT_CACHE = {}
SORT_LOCK = threading.Lock()

def build_summary():
    values = [r["Nilai"] for r in DATA]
    if not values:
        return {"total": 0, "average": 0, "median": 0, "highest": 0, "lowest": 0,
                "histogram": [], "prodi": []}
    ordered = sorted(values)
    n = len(ordered)
    low = int(ordered[0] // 5 * 5)
    high = int(ordered[-1] // 5 * 5)
    bins = {start: 0 for start in range(low, high + 1, 5)}
    for v in values:
        bins[int(v // 5 * 5)] += 1
    groups = {}
    for r in DATA:
        groups.setdefault(r["Prodi"], []).append(r["Nilai"])
    prodi = sorted(({"name": k, "count": len(v), "average": sum(v) / len(v)}
                    for k, v in groups.items()), key=lambda p: -p["average"])
    return {"total": n, "average": sum(values) / n,
            "median": (ordered[(n - 1) // 2] + ordered[n // 2]) / 2,
            "highest": ordered[-1], "lowest": ordered[0],
            "histogram": [{"from": k, "count": c} for k, c in bins.items()],
            "prodi": prodi}


SUMMARY = build_summary()


def sorted_rows(algorithm):
    with SORT_LOCK:
        if algorithm not in SORT_CACHE:
            started = time.perf_counter()
            rows = ALGORITHMS[algorithm](DATA)
            SORT_CACHE[algorithm] = (rows, time.perf_counter() - started)
        return SORT_CACHE[algorithm]


def query_rows():
    keyword = request.args.get("q", "").strip().lower()
    prodi = request.args.get("prodi", "")
    algorithm = request.args.get("algorithm", "")
    rows, seconds = DATA, None
    if algorithm in ALGORITHMS:
        rows, seconds = sorted_rows(algorithm)
        if request.args.get("order") == "desc":
            rows = rows[::-1]
    if prodi:
        rows = [r for r in rows if r["Prodi"] == prodi]
    if keyword:
        rows = [r for r in rows if keyword in r["NIM"].lower()
                or keyword in r["Nama"].lower() or keyword in r["Prodi"].lower()]
    return rows, seconds


@app.route("/")
def index():
    return render_template("index.html", data_error=DATA_ERROR, summary=SUMMARY,
                           prodi=PRODI, complexities=COMPLEXITIES, sizes=size_options(),
                           algorithms=list(ALGORITHMS))


@app.route("/api/data")
def api_data():
    rows, seconds = query_rows()
    page = max(1, request.args.get("page", 1, type=int))
    per_page = min(100, max(10, request.args.get("per_page", 25, type=int)))
    pages = max(1, (len(rows) + per_page - 1) // per_page)
    page = min(page, pages)
    start = (page - 1) * per_page
    return jsonify(rows=rows[start:start + per_page], total=len(rows), page=page,
                   pages=pages, start=start, seconds=seconds)


@app.route("/api/export")
def api_export():
    rows, _ = query_rows()
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["NIM", "Nama", "Prodi", "Nilai"])
    for r in rows:
        # Cegah teks dibaca sebagai rumus saat dibuka di Excel.
        text = [("'" + v) if v[:1] in ("=", "+", "-", "@") else v
                for v in (r["NIM"], r["Nama"], r["Prodi"])]
        writer.writerow(text + [f'{r["Nilai"]:.2f}'])
    return Response("\ufeff" + out.getvalue(), mimetype="text/csv",
                    headers={"Content-Disposition": "attachment; filename=hasil_sortify.csv"})


def size_options():
    total = len(DATA)
    return sorted({min(s, total) for s in (1000, 2500, 5000, 10000)} - {0})


# Satu permintaan menguji satu algoritma, tanpa thread latar belakang.
@app.route("/api/benchmark/run", methods=["POST"])
def benchmark_run():
    body = request.get_json(silent=True) or {}
    name, size = body.get("algorithm"), body.get("size")
    if name not in ALGORITHMS or size not in size_options():
        return jsonify(ok=False, message="Algoritma atau ukuran data tidak dikenal."), 400
    sample = DATA[:size]
    started = time.perf_counter()
    ALGORITHMS[name](sample)
    return jsonify(ok=True, seconds=time.perf_counter() - started)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=False)
