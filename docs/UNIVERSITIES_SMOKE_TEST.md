# Universities module — manual smoke test

Use this checklist after deploying or changing the Universities admin page.  
**Prerequisites:** AbroadRunway API running, admin app running, `NEXT_PUBLIC_API_BASE_URL` pointing at your API (e.g. `http://localhost:5001` if your server uses port **5001**).

---

## 1. Auth (admin)

1. Open `/login`.
2. Send OTP to an **ADMIN** phone number.
3. Verify OTP — you should land on `/` (dashboard).
4. Open `/universities` — page loads without redirect to login.

**Pass:** Session persists; no 401 loop.

---

## 2. List + filters

1. Table shows rows (or empty state if DB has no universities).
2. **Search** — type part of a university name; list refetches (watch network or UI).
3. **Country filter** — pick a country; list filters via `country` query.
4. **Status** — Active / Inactive / All; list uses `isActive` query.
5. **Sort** — Rank / Name / Date Added; order changes.
6. **Pagination** — if more than 8 total, use Prev/Next and page numbers.

**Pass:** No error banner; counts in header match pagination total when applicable.

---

## 3. Location dropdowns (CSC)

1. **Add University** → Country dropdown loads from `GET /api/v1/location/countries` (requires `CSC_API_KEY` in API `.env`).
2. Pick country → States load from `GET .../countries/:code/states`.
3. Pick state → Cities load from `GET .../states/:stateCode/cities`.

**Pass:** Cascading works; if CSC key missing, API returns error — fix env and retry.

---

## 4. Create (POST)

1. **Add University** — fill name, country, state, city (all required).
2. Optional: website, description, ranking type + rank, cover images.
3. **Cover images:** select 1–6 images — uploads via presigned URL (`POST /upload/presigned-url`) then `PUT` to S3; URLs stored must be `https://...` (not `blob:`).
4. Submit.

**Pass:** New row appears (or refresh list); no validation error from API.

---

## 5. Detail (GET by id)

1. Row menu → **View Details**.
2. Modal shows data; network: `GET /api/v1/admin/universities/:id`.

**Pass:** Detail matches DB; cover images render if URLs are public.

---

## 6. Edit (PATCH)

1. Row menu → **Edit** (or from detail → Edit University).
2. Form prefills from `GET /api/v1/admin/universities/:id`.
3. Change a field (e.g. description or website).
4. **Save Changes**.

**Pass:** `PATCH /api/v1/admin/universities/:id` returns 200; list row updates.

---

## 7. Status toggle (PATCH)

1. **Deactivate** / **Activate** from row menu.

**Pass:** `PATCH` with `{ isActive }`; badge updates.

---

## 8. Delete (DELETE)

1. **Delete** → confirm.

**Pass:** `DELETE /api/v1/admin/universities/:id` (204); row removed. If university has courses, API may reject — expected.

---

## Quick API curl (optional, with token)

Replace `BASE`, `TOKEN`, `ID`.

```bash
curl -s -H "Authorization: Bearer TOKEN" "$BASE/api/v1/admin/universities?page=1&limit=8"
curl -s -H "Authorization: Bearer TOKEN" "$BASE/api/v1/admin/universities/ID"
```

---

## Failure cheatsheet

| Symptom | Check |
|--------|--------|
| 401 on admin routes | Admin token; role `ADMIN` |
| Location dropdowns empty | `CSC_API_KEY` + `CSC_BASE_URL` on API |
| Upload fails | `AWS_*` + bucket; CORS on S3 for admin origin |
| Wrong port | `NEXT_PUBLIC_API_BASE_URL` matches server (5000 vs 5001) |
