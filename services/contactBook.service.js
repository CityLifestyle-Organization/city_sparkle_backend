// services/contactBook.service.js
//
// Sparkle Contact Book = Sparkle (marked Fit) + Parv + City Lifestyle + Let's Run + Achieve.
//
//   syncOwn()      every SparkleEntry with status "fit"        -> tag "sparkle"
//   syncRemote(t)  contacts of another app (read-only copy)    -> tag cl | creator | lr | cafe
//   ensureFresh()  called on every list: own = at once, other apps = every 2 minutes
//
// The SAME number in two apps = one row with two tags. Existing values are never
// overwritten, only empty fields are filled. Nothing is ever written to the other apps.
const mongoose = require("mongoose");
const ContactBookRow = require("../models/contactBookRow.model");
const SparkleEntry = require("../models/sparkleEntry.model");
const { getConnection, isConfigured, LABEL } = require("../config/remoteDbs");
const { escapeRegex } = require("../utils/validators");

const REMOTE_TAGS = ["cl", "creator", "lr", "cafe"];
const ALL_TAGS = ["sparkle", ...REMOTE_TAGS];

const OWN_EVERY_MS = 3 * 1000;
const REMOTE_EVERY_MS = 2 * 60 * 1000;

const text = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
const localMobile = (v) => {
  const d = String(v ?? "").replace(/\D/g, "");
  const m = d.length >= 10 ? d.slice(-10) : "";
  return /^[6-9]\d{9}$/.test(m) ? m : "";
};
const httpOnly = (v) => (/^https?:\/\//i.test(text(v)) ? text(v) : "");
const refs = (v) => (Array.isArray(v) ? v.map(text).filter(Boolean) : []);

const FILL = ["companyName", "designation", "companyCategory", "area", "address", "email", "instagramId", "profileImage"];

const loose = () => new mongoose.Schema({}, { strict: false, autoIndex: false });

// Row of another app -> row of this Contact Book (or null when unusable).
const fromRemote = (tag, r) => {
  const name = text(r.name);
  const mobile = localMobile(r.mobile);
  if (!name || !mobile) return null;
  return {
    fullName: name,
    whatsappNumber: mobile,
    companyName: text(r.companyName),
    designation: text(r.designation),
    companyCategory: text(r.profession),
    area: text(r.area),
    address: text(r.address),
    email: text(r.email).toLowerCase(),
    instagramId: text(r.instagramId),
    profileImage: httpOnly(r.profileImage),
    references: refs(r.references),
    when: r.updatedAt || r.createdAt || new Date(),
  };
};

const fromEntry = (e) => ({
  fullName: text(e.fullName),
  whatsappNumber: localMobile(e.whatsappNumber),
  companyName: text(e.companyName),
  designation: text(e.designation),
  companyCategory: text(e.companyCategory),
  area: text(e.area),
  address: text(e.address),
  email: text(e.email).toLowerCase(),
  instagramId: text(e.instagramId),
  profileImage: text(e.profileImage), // relative path is fine here (own uploads)
  references: refs(e.references),
  when: e.decidedAt || e.createdAt || new Date(),
  entryId: String(e._id),
});

// Save a batch: new number -> new row, existing number -> add the tag + fill empty fields.
const saveBatch = async (tag, stamp, rawItems) => {
  if (!rawItems.length) return;

  // The same number twice in one batch -> keep the first, fill its empty fields.
  const unique = new Map();
  for (const inc of rawItems) {
    const first = unique.get(inc.whatsappNumber);
    if (!first) {
      unique.set(inc.whatsappNumber, { ...inc });
      continue;
    }
    FILL.forEach((f) => {
      if (inc[f] && !first[f]) first[f] = inc[f];
    });
  }
  const items = [...unique.values()];
  const found = await ContactBookRow.find({ whatsappNumber: { $in: items.map((i) => i.whatsappNumber) } }).lean();
  const byMobile = new Map(found.map((d) => [d.whatsappNumber, d]));
  const ops = [];

  for (const inc of items) {
    const ex = byMobile.get(inc.whatsappNumber);
    if (!ex) {
      ops.push({
        insertOne: {
          document: {
            fullName: inc.fullName,
            whatsappNumber: inc.whatsappNumber,
            companyName: inc.companyName,
            designation: inc.designation,
            companyCategory: inc.companyCategory,
            area: inc.area,
            address: inc.address,
            email: inc.email,
            instagramId: inc.instagramId,
            profileImage: inc.profileImage,
            references: inc.references,
            tags: [tag],
            stamps: { [tag]: stamp },
            sparkleEntryId: tag === "sparkle" ? inc.entryId || "" : "",
            decidedAt: inc.when,
          },
        },
      });
      continue;
    }

    const set = { [`stamps.${tag}`]: stamp };
    FILL.forEach((f) => {
      if (inc[f] && !text(ex[f])) set[f] = inc[f];
    });
    const mergedRefs = [...new Set([...(ex.references || []), ...(inc.references || [])])];
    if (mergedRefs.length !== (ex.references || []).length) set.references = mergedRefs;
    if (tag === "sparkle") set.sparkleEntryId = inc.entryId || "";
    ops.push({ updateOne: { filter: { _id: ex._id }, update: { $set: set, $addToSet: { tags: tag } } } });
  }

  if (ops.length) {
    try {
      await ContactBookRow.bulkWrite(ops, { ordered: false });
    } catch (error) {
      // 11000 = another request saved the same number a moment ago: harmless.
      const only11000 = (error.writeErrors || []).length > 0 && error.writeErrors.every((w) => w.code === 11000);
      if (!only11000) throw error;
    }
  }
};

// A number that is no longer in that app loses its tag; a row with no tag is removed.
const dropOld = async (tag, stamp) => {
  await ContactBookRow.updateMany(
    { tags: tag, [`stamps.${tag}`]: { $ne: stamp } },
    { $pull: { tags: tag }, $set: { [`stamps.${tag}`]: "" }, ...(tag === "sparkle" ? { $unset: { sparkleEntryId: "" } } : {}) }
  );
  await ContactBookRow.deleteMany({ tags: { $size: 0 } });
};

let ownRunning = null;
let ownLast = 0;

const syncOwn = () => {
  if (ownRunning) return ownRunning;
  ownRunning = (async () => {
    const stamp = String(Date.now());
    let batch = [];
    for await (const e of SparkleEntry.find({ status: "fit", isDeleted: { $ne: true } }).lean().cursor()) {
      const inc = fromEntry(e);
      if (!inc.fullName || !inc.whatsappNumber) continue;
      batch.push(inc);
      if (batch.length >= 500) {
        await saveBatch("sparkle", stamp, batch);
        batch = [];
      }
    }
    await saveBatch("sparkle", stamp, batch);
    await dropOld("sparkle", stamp);
    ownLast = Date.now();
  })().finally(() => {
    ownRunning = null;
  });
  return ownRunning;
};

const remoteRunning = {};
const remoteLast = {};

const syncRemote = (tag) => {
  if (!REMOTE_TAGS.includes(tag) || !isConfigured(tag)) return Promise.resolve({ skipped: "not-configured" });
  if (remoteRunning[tag]) return remoteRunning[tag];

  remoteRunning[tag] = (async () => {
    const stamp = String(Date.now());
    const connection = await getConnection(tag);
    const collection = tag === "lr" ? "contactbooks" : "members";
    const Read = connection.models.ContactRead || connection.model("ContactRead", loose(), collection);

    // Only the contacts that BELONG to that app (a copy made from another app has the
    // other app's tag and is not taken again). A member with no `sources` is that app's own.
    const query =
      tag === "lr"
        ? { tags: "lr" }
        : { mobileStatus: "valid", $or: [{ sources: tag }, { sources: { $exists: false } }] };

    let batch = [];
    let seen = 0;
    for await (const r of Read.find(query).lean().cursor()) {
      const inc = fromRemote(tag, r);
      if (!inc) continue;
      seen += 1;
      batch.push(inc);
      if (batch.length >= 500) {
        await saveBatch(tag, stamp, batch);
        batch = [];
      }
    }
    await saveBatch(tag, stamp, batch);
    await dropOld(tag, stamp);
    remoteLast[tag] = Date.now();
    return { seen };
  })()
    .catch((error) => {
      console.error(`[contact-book] ${LABEL[tag]} sync failed:`, error.message);
      throw error;
    })
    .finally(() => {
      remoteRunning[tag] = null;
    });

  return remoteRunning[tag];
};

// First time: wait for the copy. Later: refresh in the background.
const ensureFresh = async () => {
  if (Date.now() - ownLast > OWN_EVERY_MS) await syncOwn();

  for (const tag of REMOTE_TAGS) {
    if (!isConfigured(tag)) continue;
    const last = remoteLast[tag];
    try {
      if (!last) await syncRemote(tag);
      else if (Date.now() - last > REMOTE_EVERY_MS) syncRemote(tag).catch(() => {});
    } catch (error) {
      console.error(`[contact-book] ${LABEL[tag]} refresh skipped:`, error.message);
    }
  }
};

// Called after Fit / Unfit / Move back / Delete so the list is right at once.
const invalidateOwn = () => {
  ownLast = 0;
};

const connected = () => {
  const out = { sparkle: true };
  REMOTE_TAGS.forEach((t) => (out[t] = isConfigured(t)));
  return out;
};

const SORTABLE = ["fullName", "whatsappNumber", "companyCategory", "area", "createdAt", "decidedAt"];

// Alphabet order that ignores capital / small letters. Default = Full Name A -> Z.
const COLLATION = { locale: "en", strength: 2 };
const sortSpec = (q = {}) => {
  const sortBy = SORTABLE.includes(q.sortBy) ? q.sortBy : "fullName";
  const textual = ["fullName", "whatsappNumber", "companyCategory", "area"].includes(sortBy);
  const asked = String(q.sortOrder || "").toLowerCase();
  const dir = asked === "asc" ? 1 : asked === "desc" ? -1 : textual ? 1 : -1;
  const sort = { [sortBy]: dir };
  if (sortBy !== "fullName") sort.fullName = 1;
  sort.whatsappNumber = 1;
  return sort;
};

const buildFilter = (q = {}, withSource = true) => {
  const filter = {};
  const search = text(q.search);
  if (search) {
    const re = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { fullName: re },
      { whatsappNumber: re },
      { companyName: re },
      { area: re },
      { email: re },
      { instagramId: re },
      { references: re },
    ];
  }
  const ids = String(q.ids || "")
    .split(",")
    .map((x) => x.trim())
    .filter((x) => /^[a-f\d]{24}$/i.test(x));
  if (ids.length) filter._id = { $in: ids };
  // Company category / reference filters (same as the other apps' Contact Book).
  // Several values at once, joined with "||" (any of them matches).
  const multi = (v) => String(v || "").split("||").map(text).filter(Boolean);
  const cats = multi(q.category);
  if (cats.length) filter.companyCategory = { $in: cats };
  const refs = multi(q.reference);
  if (refs.length) filter.references = { $in: refs };
  if (withSource && ALL_TAGS.includes(q.source)) filter.tags = q.source;
  return filter;
};

// Values for the "All Company Categories" / "All References" dropdowns.
const filterOptions = async () => {
  await ensureFresh();
  const [categories, references] = await Promise.all([
    ContactBookRow.distinct("companyCategory", { companyCategory: { $ne: "" } }),
    ContactBookRow.distinct("references", { references: { $ne: "" } }),
  ]);
  const sort = (a) => a.map(text).filter(Boolean).sort((x, y) => x.localeCompare(y, "en", { sensitivity: "base" }));
  return { categories: sort(categories), references: sort(references) };
};

const list = async (q = {}) => {
  await ensureFresh();

  const page = Math.max(parseInt(q.page, 10) || 1, 1);
  const limitRaw = parseInt(q.limit, 10);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 1000) : 10;
  const filter = buildFilter(q);
  const [data, total, perTag, all] = await Promise.all([
    ContactBookRow.find(filter).sort(sortSpec(q)).collation(COLLATION).skip((page - 1) * limit).limit(limit).lean(),
    ContactBookRow.countDocuments(filter),
    ContactBookRow.aggregate([{ $match: buildFilter(q, false) }, { $unwind: "$tags" }, { $group: { _id: "$tags", n: { $sum: 1 } } }]),
    ContactBookRow.countDocuments(buildFilter(q, false)),
  ]);

  const summary = { all };
  ALL_TAGS.forEach((t) => (summary[t] = 0));
  perTag.forEach((r) => {
    summary[r._id] = r.n;
  });

  return {
    data,
    pagination: { total, page, limit, totalPages: Math.max(Math.ceil(total / limit), 1) },
    summary,
    connected: connected(),
    labels: LABEL,
  };
};

// CSV text of the current filters (or only ?ids=a,b,c), same order as the screen (Full Name A -> Z by default).
const csvCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

const exportRows = async (q = {}) => {
  await ensureFresh();
  const rows = await ContactBookRow.find(buildFilter(q)).sort(sortSpec(q)).collation(COLLATION).limit(50000).lean();

  const header = [
    "Sr No", "Full Name", "Instagram", "Source", "WhatsApp Number", "Company",
    "Designation", "Category", "Area", "Address", "Email", "References",
  ];
  const body = rows.map((r, i) => [
    i + 1,
    r.fullName,
    r.instagramId ? `https://instagram.com/${r.instagramId}` : "",
    (r.tags || []).map((t) => LABEL[t] || t).join(", "),
    r.whatsappNumber,
    r.companyName,
    r.designation,
    r.companyCategory,
    r.area,
    r.address,
    r.email,
    (r.references || []).join(" & "),
  ]);
  // BOM first, so Excel shows Gujarati / Hindi names correctly.
  return "\uFEFF" + [header, ...body].map((r) => r.map(csvCell).join(",")).join("\r\n");
};

module.exports = { list, exportRows, filterOptions, syncOwn, syncRemote, invalidateOwn, ensureFresh, ALL_TAGS };
