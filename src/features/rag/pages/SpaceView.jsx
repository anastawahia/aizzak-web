import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FileText, FolderOpen, Loader2, MessagesSquare, X, Zap } from 'lucide-react';
import { useSettings } from '../../../contexts/SettingsContext';
import { useAuth } from '../../../contexts/AuthContext';
import AppHeader from '../../../components/AppHeader';
import { firstName } from '../../../utils/name';
import {
  createRagConversation,
  listPinnedFileIds,
  listRagConversations,
  listSpaces,
  listWorkspaceKnowledgeFiles,
} from '../api';
import ConversationsPanel from '../components/ConversationsPanel';
import WorkspaceFiles from '../components/WorkspaceFiles';
import RagConversation from './RagConversation';

/**
 * One space, as three columns: its conversations, the open conversation, and
 * its files.
 *
 * **This page owns the reads.** The two side panels take their lists as props
 * and issue none of their own, because both of them would otherwise re-fetch
 * on every hop between two threads of the SAME space — the lists have not
 * changed, and two independent fetches can also land out of order and show a
 * file the conversation panel says was deleted. One fetch here, two consumers.
 */
export default function SpaceView() {
  const { t } = useSettings();
  const { dbUser } = useAuth();
  const navigate = useNavigate();
  const { spaceId, conversationId } = useParams();

  const [space, setSpace] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [files, setFiles] = useState([]);
  const [pinnedFileIds, setPinnedFileIds] = useState([]);
  const [conversation, setConversation] = useState(null);
  const [totalTokens, setTotalTokens] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openPanel, setOpenPanel] = useState(null);
  // One auto-create per empty space, not one per render: the effect below
  // fires again while the POST is still open, and without this the first visit
  // to an empty space would mint two threads.
  const creatingRef = useRef(false);

  // Back to the index with the reason attached, rather than a blank column
  // over a space that is not there. Bookmarks outlive spaces, and the data
  // wipe of 2026-08-16 means quite a few of them name nothing at all.
  const leave = useCallback((message) => {
    navigate('/rag', { replace: true, state: { spacesMessage: message } });
  }, [navigate]);

  // There is no `GET /spaces/{id}`, and there does not need to be: the listing
  // is what carries `bytes_used` and the two counters, so the row for this
  // space comes from the same call the index page makes. An id that is not in
  // it is a space this workspace does not own — the same answer a 404 gives.
  const findSpace = useCallback(async () => {
    const spaces = await listSpaces();
    return spaces.find((item) => item.id === spaceId) ?? null;
  }, [spaceId]);

  const load = useCallback(async () => {
    if (!spaceId) return;
    try {
      const [current, nextConversations, nextFiles] = await Promise.all([
        findSpace(),
        listRagConversations(spaceId),
        listWorkspaceKnowledgeFiles(spaceId),
      ]);
      if (!current) {
        leave(t('الوحدة غير موجودة أو حُذفت.', 'That space does not exist or was deleted.'));
        return;
      }
      setSpace(current);
      setConversations(nextConversations);
      setFiles(nextFiles);
    } catch (err) {
      if (err?.response?.status === 404) {
        leave(t('الوحدة غير موجودة أو حُذفت.', 'That space does not exist or was deleted.'));
        return;
      }
      setError(err?.response?.data?.detail || err.message);
    } finally {
      setLoading(false);
    }
  }, [spaceId, findSpace, leave, t]);

  // Deferred a microtask, the pattern the retired `RagHome` used: the effect
  // body itself must not setState synchronously, and these resolve into one.
  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  // `/rag/s/:spaceId` with no thread lands on one rather than on nothing. The
  // listing is newest-first (the server orders by its time-ordered id), so the
  // most recently started thread is the one that opens; an empty space gets a
  // thread minted for it, because an empty middle column is a poor first
  // impression of a feature whose whole point is the conversation.
  useEffect(() => {
    if (loading || !space || conversationId) return;
    if (conversations.length > 0) {
      navigate(`/rag/s/${spaceId}/${conversations[0].id}`, { replace: true });
      return;
    }
    if (creatingRef.current) return;
    creatingRef.current = true;
    createRagConversation(spaceId, t('محادثة جديدة', 'New conversation'))
      .then((next) => {
        setConversations([next]);
        navigate(`/rag/s/${spaceId}/${next.id}`, { replace: true });
      })
      .catch((err) => setError(err?.response?.data?.detail || err.message))
      .finally(() => { creatingRef.current = false; });
  }, [loading, space, conversationId, conversations, spaceId, navigate, t]);

  const refreshPins = useCallback(async () => {
    if (!conversationId) { setPinnedFileIds([]); return; }
    try { setPinnedFileIds(await listPinnedFileIds(conversationId)); }
    catch (err) { setError(err?.response?.data?.detail || err.message); }
  }, [conversationId]);

  useEffect(() => { void Promise.resolve().then(refreshPins); }, [refreshPins]);

  /**
   * Re-read after any write to the space's files.
   *
   * The SPACE is re-read alongside them, and that is the point: `bytes_used`
   * is the server's number, and recomputing it here from the rows would drift
   * the moment another tab uploads or a delete lands elsewhere. The pins go
   * too — deleting a file leaves its pin behind (there is no cross-module
   * cascade), so the panel would otherwise keep showing a pin to a file that
   * is gone.
   */
  const refreshFiles = useCallback(async () => {
    try {
      const [current, nextFiles] = await Promise.all([
        findSpace(),
        listWorkspaceKnowledgeFiles(spaceId),
      ]);
      // Only when it is still there: a space deleted from another tab must not
      // blank this screen mid-upload, and the next navigation resolves it.
      if (current) setSpace(current);
      setFiles(nextFiles);
      await refreshPins();
    } catch (err) { setError(err?.response?.data?.detail || err.message); }
  }, [findSpace, spaceId, refreshPins]);

  const selectConversation = useCallback((id) => {
    setOpenPanel(null);
    navigate(`/rag/s/${spaceId}/${id}`);
  }, [navigate, spaceId]);

  const conversationCreated = useCallback((next) => {
    // Prepended rather than re-fetched: the server lists newest first, so this
    // is the position the next read would put it in anyway.
    setConversations((previous) => [next, ...previous]);
    navigate(`/rag/s/${spaceId}/${next.id}`);
  }, [navigate, spaceId]);

  const conversationRenamed = useCallback((renamed) => {
    setConversations((previous) => previous.map((item) => (item.id === renamed.id ? renamed : item)));
    // The header renders the OPEN thread's title, so it has to follow a rename
    // of the row that is currently on screen.
    if (renamed.id === conversationId) setConversation(renamed);
  }, [conversationId]);

  const conversationDeleted = useCallback(async (deletedId) => {
    const remaining = conversations.filter((item) => item.id !== deletedId);
    setConversations(remaining);
    if (deletedId !== conversationId) return;
    // Landing on the space rather than picking a thread here: that route
    // already knows what to do with an empty space, and duplicating the choice
    // would be two answers to one question.
    navigate(remaining[0] ? `/rag/s/${spaceId}/${remaining[0].id}` : `/rag/s/${spaceId}`, { replace: true });
  }, [conversations, conversationId, navigate, spaceId]);

  /**
   * The open thread turned out not to exist (deleted in another tab, or a
   * bookmark from before the wipe).
   *
   * The LIST is re-read before bouncing, and that order is the whole point:
   * bouncing straight to `/rag/s/:spaceId` would send the redirect effect back
   * to `conversations[0]` — which, if the stale list still names the thread
   * that just 404'd, is the same dead id again, and the two would trade the
   * URL back and forth forever. Refreshing first means the effect chooses from
   * what the server actually has.
   */
  const conversationMissing = useCallback(async () => {
    try { setConversations(await listRagConversations(spaceId)); }
    catch (err) { setError(err?.response?.data?.detail || err.message); }
    navigate(`/rag/s/${spaceId}`, { replace: true });
  }, [navigate, spaceId]);

  if (loading || !space) {
    return (
      <div className="rag-shell rag-feature-shell">
        <AppHeader brandTo="/rag" showBackArrow hideBrandOnMobile />
        <main className="rag-workspace rag-feature-workspace">
          <div className="rag-chat-empty"><Loader2 className="spin" size={28} /></div>
        </main>
      </div>
    );
  }

  return (
    <div className="rag-shell rag-feature-shell">
      <AppHeader
        brandTo="/rag"
        showBackArrow
        hideBrandOnMobile
        subtitle={dbUser?.username ? `${t('مرحباً', 'Welcome')}، ${firstName(dbUser.username)} 👋` : t('اسأل بياناتك', 'Ask Your Data')}
        center={(
          <>
            <FolderOpen size={16} /> {space.name}
            {conversation && (
              <>
                {' · '}
                <MessagesSquare size={16} /> {conversation.title || t('محادثة بلا عنوان', 'Untitled conversation')}
              </>
            )}
          </>
        )}
        counter={<div className="rag-token-counter"><Zap size={15} /><span>{totalTokens}</span></div>}
        leading={(
          <>
            <button
              type="button"
              className="btn btn-secondary rag-menu-btn"
              onClick={() => setOpenPanel('conversations')}
              aria-label={t('فتح المحادثات', 'Open conversations')}
              aria-expanded={openPanel === 'conversations'}
              title={t('المحادثات', 'Conversations')}
            >
              <MessagesSquare size={18} />
            </button>
            <button
              type="button"
              className="btn btn-secondary rag-files-btn"
              onClick={() => setOpenPanel('files')}
              aria-label={t('فتح الملفات', 'Open files')}
              aria-expanded={openPanel === 'files'}
              title={t('الملفات', 'Files')}
            >
              <FileText size={18} />
            </button>
          </>
        )}
      />
      {error && (
        <div role="alert" className="rag-error-banner">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}><X size={16} /></button>
        </div>
      )}

      {/* DOM order is the REVERSE of the layout the plan draws, because the app
          runs in `dir="rtl"`: the first child paints furthest right. So files
          first (right column), then the chat, then the conversations (left) —
          §0.3. In English the whole screen mirrors, as every other screen here
          already does. */}
      {openPanel && (
        <button
          type="button"
          className="rag-sidebar-backdrop"
          onClick={() => setOpenPanel(null)}
          aria-label={t('إغلاق اللوحة', 'Close panel')}
        />
      )}

      <main className="rag-workspace rag-feature-workspace">
        <WorkspaceFiles
          spaceId={spaceId}
          bytesUsed={space.bytes_used}
          files={files}
          onChanged={refreshFiles}
          conversationId={conversationId}
          pinnedFileIds={pinnedFileIds}
          onPinsChanged={refreshPins}
          open={openPanel === 'files'}
          onClose={() => setOpenPanel(null)}
        />

        {conversationId
          ? (
            <RagConversation
              key={conversationId}
              conversationId={conversationId}
              onLoaded={setConversation}
              onTokens={setTotalTokens}
              onMissing={conversationMissing}
              onError={setError}
            />
          )
          : <section className="glass-panel rag-chat-panel active"><div className="rag-chat-empty"><Loader2 className="spin" size={28} /></div></section>}

        <ConversationsPanel
          spaceId={spaceId}
          conversations={conversations}
          conversationId={conversationId}
          conversation={conversation}
          onSelect={selectConversation}
          onCreated={conversationCreated}
          onRenamed={conversationRenamed}
          onDeleted={conversationDeleted}
          onConversationChanged={setConversation}
          onError={setError}
          open={openPanel === 'conversations'}
          onClose={() => setOpenPanel(null)}
        />
      </main>
    </div>
  );
}
