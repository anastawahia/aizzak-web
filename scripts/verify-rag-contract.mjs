import { readFile } from 'node:fs/promises';

const specification = JSON.parse(await readFile(new URL('../openapi.json', import.meta.url), 'utf8'));

function fail(message) {
  throw new Error(`RAG OpenAPI contract failed: ${message}`);
}

function operation(path, method) {
  const result = specification.paths?.[path]?.[method];
  if (!result) fail(`${method.toUpperCase()} ${path} is missing`);
  return result;
}

function parametersFor(operationDefinition) {
  return [...(operationDefinition.parameters ?? [])];
}

function requireParameter(operationDefinition, name, location) {
  const found = parametersFor(operationDefinition).some((parameter) => (
    parameter.name === name && parameter.in === location
  ));
  if (!found) fail(`parameter ${location}.${name} is missing`);
}

function dereference(value) {
  if (!value?.$ref) return value;
  const parts = value.$ref.replace(/^#\//, '').split('/');
  return parts.reduce((current, part) => current?.[part], specification);
}

function jsonSchema(operationDefinition) {
  const body = dereference(operationDefinition.requestBody);
  const schema = body?.content?.['application/json']?.schema;
  if (!schema) fail('application/json request body is missing');
  return dereference(schema);
}

function requireBodyProperty(operationDefinition, property) {
  const schema = jsonSchema(operationDefinition);
  if (!schema?.properties?.[property]) fail(`request body property ${property} is missing`);
}

// ── Spaces (frontend plan §ف-٨) ──────────────────────────────────────
// A space is the container everything else in this feature is scoped BY, so
// its four routes are checked before anything that reads through them. The
// listing's response shape is checked too, and `bytes_used` most of all: it is
// the only number behind the quota meter, and a client that lost it would
// render an empty bar over a space that is actually full — the meter lying is
// the one failure §ف-٧ exists to prevent.
const spacesList = operation('/api/v1/spaces', 'get');
const spaceSchema = dereference(
  dereference(spacesList.responses?.['200']?.content?.['application/json']?.schema)
    ?.properties?.data?.items,
);
for (const property of ['id', 'name', 'bytes_used', 'file_count', 'conversation_count']) {
  if (!spaceSchema?.properties?.[property]) fail(`SpaceOut.${property} is missing`);
}

// `file_count`/`conversation_count` above are not decoration either: the
// delete confirmation NAMES them, and a confirmation that cannot say what it
// is about to destroy is the defect §ف-٤ calls a UI error, not a user error.
requireBodyProperty(operation('/api/v1/spaces', 'post'), 'name');

const spaceRename = operation('/api/v1/spaces/{space_id}', 'patch');
requireParameter(spaceRename, 'space_id', 'path');
requireBodyProperty(spaceRename, 'name');
requireParameter(operation('/api/v1/spaces/{space_id}', 'delete'), 'space_id', 'path');

const conversationsList = operation('/api/v1/conversations', 'get');
requireParameter(conversationsList, 'agent_key', 'query');
// Without this filter every space's threads come back in one list, and the
// left column of a space would show conversations that space does not own.
requireParameter(conversationsList, 'space_id', 'query');

const conversationsCreate = operation('/api/v1/conversations', 'post');
requireBodyProperty(conversationsCreate, 'agent_key');
requireBodyProperty(conversationsCreate, 'title');
// A thread's space is fixed at creation and never moved, so losing this
// property would not misfile a thread visibly — it would 422 every "new
// conversation" click, or worse, file them all somewhere the user never chose.
requireBodyProperty(conversationsCreate, 'space_id');

for (const method of ['get', 'patch', 'delete']) {
  requireParameter(operation('/api/v1/conversations/{conversation_id}', method), 'conversation_id', 'path');
}

// BE-RAG-001. The rename UI is only honest while the backend still accepts a
// title here, so the build fails rather than shipping a button that 404s.
requireBodyProperty(operation('/api/v1/conversations/{conversation_id}', 'patch'), 'title');

// BE-RAG-002. The create form NAMES the model that will answer, so the build
// fails rather than shipping a label with nothing behind it. The properties
// are checked too: an entry without `model`/`available` would render as an
// empty name or a permanently-unavailable badge.
const modelsList = operation('/api/v1/models', 'get');
const modelSchema = dereference(
  dereference(modelsList.responses?.['200']?.content?.['application/json']?.schema)
    ?.properties?.data?.items,
);
for (const property of ['capability', 'provider', 'model', 'available']) {
  if (!modelSchema?.properties?.[property]) fail(`ModelOut.${property} is missing`);
}

// BE-RAG-003. The picker writes through this route; without it the control
// would silently do nothing, which is worse than not offering it.
const modelPin = operation('/api/v1/conversations/{conversation_id}/model', 'put');
requireParameter(modelPin, 'conversation_id', 'path');
requireBodyProperty(modelPin, 'route');

const messagesList = operation('/api/v1/conversations/{conversation_id}/messages', 'get');
requireParameter(messagesList, 'conversation_id', 'path');

const messagesSend = operation('/api/v1/conversations/{conversation_id}/messages', 'post');
requireParameter(messagesSend, 'conversation_id', 'path');
requireBodyProperty(messagesSend, 'content');
requireBodyProperty(messagesSend, 'stream');

// BE-RAG-004. The per-message delete control writes through this route, and
// it is NESTED under its thread on purpose — the pair of path parameters IS
// the server's ownership check. Losing either one would turn the button into
// a 404, so the build fails first.
const messageDelete = operation('/api/v1/conversations/{conversation_id}/messages/{message_id}', 'delete');
requireParameter(messageDelete, 'conversation_id', 'path');
requireParameter(messageDelete, 'message_id', 'path');

// BE-RAG-005. The per-conversation file panel and the count on every
// conversation card both read this route, and the pin/unpin controls write
// through it. The response shape is checked too: `file_id` is what the client
// JOINS against `GET /files` to render a name, so losing it would leave the
// panel showing pins it cannot label.
const pinsList = operation('/api/v1/conversations/{conversation_id}/files', 'get');
requireParameter(pinsList, 'conversation_id', 'path');
const pinSchema = dereference(
  dereference(pinsList.responses?.['200']?.content?.['application/json']?.schema)
    ?.properties?.data?.items,
);
if (!pinSchema?.properties?.file_id) fail('ConversationFileOut.file_id is missing');

const pinCreate = operation('/api/v1/conversations/{conversation_id}/files', 'post');
requireParameter(pinCreate, 'conversation_id', 'path');
requireBodyProperty(pinCreate, 'file_id');

const pinDelete = operation('/api/v1/conversations/{conversation_id}/files/{file_id}', 'delete');
requireParameter(pinDelete, 'conversation_id', 'path');
requireParameter(pinDelete, 'file_id', 'path');

// The file panel reads this, and `space_id` is what makes it the SPACE's file
// list rather than the workspace's. Losing the filter would show every space's
// files in every space — the exact confusion decision 1 removed.
requireParameter(operation('/api/v1/files', 'get'), 'space_id', 'query');

const filesRegister = operation('/api/v1/files', 'post');
for (const property of ['space_id', 'name', 'content_type', 'size_bytes']) requireBodyProperty(filesRegister, property);
for (const method of ['delete']) requireParameter(operation('/api/v1/files/{file_id}', method), 'file_id', 'path');

// BE-RAG-006. The inline rename form writes through this route, and it is the
// server that owns the extension policy — the UI sends what was typed and
// renders what came back. Losing the route would turn Save into a 405 the
// user cannot distinguish from a rejected name.
const fileRename = operation('/api/v1/files/{file_id}', 'patch');
requireParameter(fileRename, 'file_id', 'path');
requireBodyProperty(fileRename, 'name');
requireParameter(operation('/api/v1/files/{file_id}/complete', 'post'), 'file_id', 'path');
// Joined against `GET /files` by id to show each file's index status, so it
// has to be filtered by the SAME space — otherwise the join silently walks a
// larger set on one side and pairs nothing new, hiding the drift.
requireParameter(operation('/api/v1/knowledge/documents', 'get'), 'space_id', 'query');

// Manual indexing. This route is the ONLY thing that starts ingestion —
// completing an upload registers nothing — so losing it would not degrade a
// feature, it would make every newly uploaded file permanently unsearchable
// while the panel kept offering an index button that 405s. `file_id` is
// checked because this is the one knowledge route keyed on a FILE rather than
// a document: renamed on the server, it would still type-check here (both are
// strings) and 422 on the first press.
requireBodyProperty(operation('/api/v1/knowledge/documents', 'post'), 'file_id');

// BE-RAG-007/008. Reached from the panel only as a failed document's retry —
// the re-index button went away with automatic indexing. The control writes
// through the POST and then POLLS the GET; without the GET the UI would start
// a rebuild it cannot then report on, which is worse than not offering the
// button. `document_ids` is checked because the route takes DOCUMENT ids, not
// file ids — sending the wrong ones would 404 after the press, having
// destroyed nothing but having promised something. The progress fields are
// checked too: a job whose
// `status`/`percent`/`items` went missing would render as a permanently blank
// panel over work that is really running.
const reindexStart = operation('/api/v1/knowledge/reindex', 'post');
requireBodyProperty(reindexStart, 'document_ids');
const reindexJob = dereference(
  operation('/api/v1/knowledge/reindex/{job_id}', 'get')
    .responses?.['200']?.content?.['application/json']?.schema,
);
for (const property of ['status', 'percent', 'total', 'finished', 'current_file_id', 'items']) {
  if (!reindexJob?.properties?.[property]) fail(`ReindexJobOut.${property} is missing`);
}
requireParameter(operation('/api/v1/knowledge/reindex/{job_id}', 'get'), 'job_id', 'path');
requireParameter(operation('/api/v1/knowledge/reindex/{job_id}/cancel', 'post'), 'job_id', 'path');

// BE-RAG-009/010/011. A summary is addressed by (document · kind · language)
// and there is NO fallback between keys, so both selectors are checked on
// every read: if either ever stopped being a parameter the server honoured,
// the panel would silently show one summary while its heading named another —
// the single worst failure this feature has, because nothing about it looks
// wrong on screen.
const summaryPath = '/api/v1/knowledge/documents/{document_id}/summary';
const summaryBuild = operation(summaryPath, 'post');
requireParameter(summaryBuild, 'document_id', 'path');
for (const property of ['kind', 'lang']) requireBodyProperty(summaryBuild, property);

for (const method of ['get', 'delete']) {
  const summaryRead = operation(summaryPath, method);
  requireParameter(summaryRead, 'document_id', 'path');
  for (const name of ['kind', 'lang']) requireParameter(summaryRead, name, 'query');
}

// The stored summary's own shape. `truncated`/`source_chunks` are checked
// alongside `text` because the panel warns when a "full" summary actually
// covers a PREFIX of the document — losing those fields would not break the
// page, it would quietly turn a summary of chapter one into a summary of the
// book.
const summaryOut = dereference(
  operation(summaryPath, 'get').responses?.['200']?.content?.['application/json']?.schema,
);
for (const property of ['text', 'kind', 'lang', 'model', 'source_chunks', 'truncated', 'built_at']) {
  if (!summaryOut?.properties?.[property]) fail(`SummaryOut.${property} is missing`);
}

// The build is watched by polling this, and the panel's progress bar and its
// terminal handling both read from it. `error` is checked because it is the
// ONLY explanation a failed or cancelled build ever gives the user.
const summaryJob = dereference(
  operation('/api/v1/knowledge/summary-jobs/{job_id}', 'get')
    .responses?.['200']?.content?.['application/json']?.schema,
);
for (const property of ['status', 'percent', 'total_chunks', 'done_chunks', 'error']) {
  if (!summaryJob?.properties?.[property]) fail(`SummaryJobOut.${property} is missing`);
}
requireParameter(operation('/api/v1/knowledge/summary-jobs/{job_id}', 'get'), 'job_id', 'path');
requireParameter(operation('/api/v1/knowledge/summary-jobs/{job_id}/cancel', 'post'), 'job_id', 'path');

// BE-RAG-012. The export is a plain GET returning bytes — no job to poll — so
// the only thing that can silently rot is its query contract. `format` is
// what decides PDF vs DOCX, and `filename` is what makes the saved file
// recognisable; losing either downloads something correct under a name nobody
// asked for, or in a format nobody chose.
const summaryExport = operation(`${summaryPath}/export`, 'get');
requireParameter(summaryExport, 'document_id', 'path');
for (const name of ['kind', 'lang', 'format', 'filename']) {
  requireParameter(summaryExport, name, 'query');
}

console.log('RAG OpenAPI contract verified.');
