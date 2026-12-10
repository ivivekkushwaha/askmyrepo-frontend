import { useState, type FormEvent } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import useSWR, { useSWRConfig } from "swr";
import {
  ApiError,
  askRepo,
  getMe,
  getMessages,
  getRepos,
  getStatus,
  indexRepo,
  logout,
  normalizeRepo,
} from "./api";
import type { IndexStatus, Source, ThreadItem } from "./types";
import { Shell } from "./components/Shell";
import { RepositoryPanel } from "./components/RepositoryPanel";
import { Conversation } from "./components/Conversation";
import { CitationInspector } from "./components/CitationInspector";

const message = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
const selectionKey = (userId: string) => `askmyrepo:selected-repo:${userId}`;
function savedSelection(userId: string): string | null {
  try {
    return window.localStorage.getItem(selectionKey(userId));
  } catch {
    return null;
  }
}
function rememberSelection(userId: string, repo: string) {
  try {
    window.localStorage.setItem(selectionKey(userId), repo);
  } catch {
    /* Storage can be unavailable in private browsing. */
  }
}
type Selection = { userId: string; repo: string; input: string };

export default function App() {
  const { mutate: mutateCache } = useSWRConfig();
  const {
    data: session,
    error: sessionError,
    isLoading: sessionLoading,
    mutate: refreshUser,
  } = useSWR("me", getMe, {
    shouldRetryOnError: false,
    revalidateOnFocus: true,
  });
  const [signedOut, setSignedOut] = useState(false);
  const user =
    signedOut ||
    (sessionError instanceof ApiError && sessionError.status === 401)
      ? undefined
      : session;
  const userId = user ? String(user.id) : "";
  const [selection, setSelection] = useState<Selection | null>(null);
  const [repoError, setRepoError] = useState("");
  const [busy, setBusy] = useState(false);
  const [question, setQuestion] = useState("");
  const [askingRepo, setAskingRepo] = useState("");
  const [askError, setAskError] = useState<{
    repo: string;
    text: string;
  } | null>(null);
  const [hiddenMessages, setHiddenMessages] = useState<
    Record<string, string[]>
  >({});
  const [selectedSource, setSelectedSource] = useState<{
    source: Source;
    repo: string;
  } | null>(null);
  const onApiError = (error: unknown) => {
    if (error instanceof ApiError && error.status === 401) {
      setSignedOut(true);
      void refreshUser(undefined, { revalidate: false });
    }
  };
  const {
    data: repos,
    error: reposError,
    isLoading: reposLoading,
    mutate: refreshRepos,
  } = useSWR(userId ? ["repos", userId] : null, getRepos, {
    shouldRetryOnError: false,
    onError: onApiError,
  });
  const storedRepo =
    userId && repos?.find((repo) => repo.repoUrl === savedSelection(userId));
  const activeRepo =
    selection?.userId === userId
      ? selection.repo
      : (storedRepo || repos?.[0])?.repoUrl || "";
  const repoInput = selection?.userId === userId ? selection.input : activeRepo;
  const activeRecord = repos?.find((repo) => repo.repoUrl === activeRepo);
  const {
    data: liveStatus,
    error: statusError,
    mutate: mutateStatus,
  } = useSWR<IndexStatus, ApiError>(
    userId && activeRepo ? ["status", userId, activeRepo] : null,
    ([, , repo]: [string, string, string]) => getStatus(repo),
    {
      shouldRetryOnError: false,
      refreshInterval: (data) =>
        data?.state === "QUEUED" || data?.state === "INDEXING" ? 2500 : 0,
      revalidateOnFocus: true,
      onError: onApiError,
      onSuccess: () => {
        void refreshRepos();
      },
    },
  );
  const status =
    statusError?.status === 404
      ? activeRecord &&
        (activeRecord.status === "READY" || activeRecord.status === "FAILED")
        ? {
            state: activeRecord.status,
            done: activeRecord.chunkCount,
            total: activeRecord.chunkCount,
            message:
              activeRecord.status === "READY"
                ? "Saved index is ready."
                : "The saved index failed. Try indexing again.",
          }
        : undefined
      : liveStatus;
  const historyKey =
    userId && activeRepo ? ["messages", userId, activeRepo] : null;
  const {
    data: thread,
    error: historyError,
    isLoading: historyLoading,
    mutate: refreshHistory,
  } = useSWR<ThreadItem[], ApiError>(
    historyKey,
    async ([, , repo]: [string, string, string]) =>
      (await getMessages(repo)).map((item) => ({
        ...item,
        id: String(item.id),
        repoUrl: repo,
      })),
    { shouldRetryOnError: false, onError: onApiError },
  );
  const visibleThread = (thread || []).filter(
    (item) =>
      !(hiddenMessages[`${userId}:${activeRepo}`] || []).includes(item.id),
  );
  function chooseRepo(repo: string) {
    setSelection({ userId, repo, input: repo });
    if (userId) rememberSelection(userId, repo);
    setRepoError("");
    setQuestion("");
    setAskError(null);
    setSelectedSource(null);
  }
  function selectInput() {
    const repo = normalizeRepo(repoInput);
    if (!repo) {
      setRepoError(
        "Enter a valid public GitHub repository URL, like https://github.com/owner/repo.",
      );
      return null;
    }
    chooseRepo(repo);
    return repo;
  }
  async function handleIndex(event: FormEvent) {
    event.preventDefault();
    const repo = selectInput();
    if (!repo || !userId || (user && user.indexesLeft <= 0)) return;
    setBusy(true);
    try {
      const result = await indexRepo(repo);
      await mutateCache(["status", userId, repo], result, {
        revalidate: false,
      });
      void refreshRepos();
      void refreshUser();
    } catch (error) {
      onApiError(error);
      setRepoError(message(error));
    } finally {
      setBusy(false);
    }
  }
  async function handleAsk(event: FormEvent) {
    event.preventDefault();
    const text = question.trim();
    const repo = activeRepo;
    const currentUser = userId;
    if (
      !repo ||
      !currentUser ||
      status?.state !== "READY" ||
      !thread ||
      historyError ||
      !text ||
      text.length > 500 ||
      askingRepo ||
      (user && user.asksLeft <= 0)
    )
      return;
    setAskingRepo(repo);
    setAskError(null);
    try {
      const result = await askRepo(repo, text);
      setQuestion((current) => (current.trim() === text ? "" : current));
      await mutateCache<ThreadItem[]>(
        ["messages", currentUser, repo],
        (current) => [
          ...(current || []),
          { ...result, question: text, repoUrl: repo, id: crypto.randomUUID() },
        ],
        { revalidate: false },
      );
      void mutateCache(["messages", currentUser, repo]);
      void refreshUser();
    } catch (error) {
      onApiError(error);
      setAskError({ repo, text: message(error) });
      void mutateCache(["status", currentUser, repo]);
    } finally {
      setAskingRepo("");
    }
  }
  async function handleLogout() {
    const previousUserId = userId;

    // 1. Immediately clear UI & session state so the view switches right away
    setSignedOut(true);
    setSelection(null);
    setQuestion("");
    setAskError(null);
    setRepoError("");
    setSelectedSource(null);
    void refreshUser(undefined, { revalidate: false });

    // 2. Clear cached SWR data for the previous user so stale repos/messages don't linger
    if (previousUserId) {
      void mutateCache(
        (key) =>
          Array.isArray(key) &&
          (key[0] === "repos" ||
            key[0] === "status" ||
            key[0] === "messages") &&
          key[1] === previousUserId,
        undefined,
        { revalidate: false },
      );
    }

    try {
      await logout();
    } catch {
      // Keep the user signed out locally even if the backend request is sleeping or fails
    }

    // 3. Jump directly to '/' without waiting for a reload
    if (
      window.location.pathname !== "/" ||
      window.location.search ||
      window.location.hash
    ) {
      window.location.replace("/");
    }
  }
  function newChat() {
    if (!activeRepo) return;
    setHiddenMessages((current) => ({
      ...current,
      [`${userId}:${activeRepo}`]: (thread || []).map((item) => item.id),
    }));
    setQuestion("");
    setAskError(null);
    setSelectedSource(null);
  }
  const sessionMessage =
    sessionError &&
    !(sessionError instanceof ApiError && sessionError.status === 401)
      ? message(sessionError)
      : undefined;
  const statusMessage =
    repoError ||
    (statusError?.status === 404
      ? activeRecord?.status === "READY" || activeRecord?.status === "FAILED"
        ? ""
        : activeRecord
          ? "Live status is unavailable. Index again to restart."
          : "This repository has not been indexed yet."
      : statusError?.message || "");
  const repoPanel = (
    <RepositoryPanel
      value={repoInput}
      onChange={(value) =>
        setSelection({ userId, repo: activeRepo, input: value })
      }
      onIndex={handleIndex}
      onCheck={() => {
        const repo = selectInput();
        if (repo && repo === activeRepo) void mutateStatus();
      }}
      busy={busy}
      status={status}
      statusError={statusMessage}
      authenticated={!!user}
      activeRepo={activeRepo}
      repos={repos}
      reposLoading={reposLoading}
      reposError={reposError ? message(reposError) : ""}
      onSelect={chooseRepo}
      onRetryRepos={() => void refreshRepos()}
      activeRecord={activeRecord}
      indexQuota={user?.indexesLeft}
    />
  );
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
    >
      <Shell
        user={user}
        onLogout={handleLogout}
        onNewChat={newChat}
        canNewChat={!!activeRepo && !!user && askingRepo !== activeRepo}
      >
        <main>
          <AnimatePresence mode="wait">
            {!user || !activeRepo ? (
              <motion.div
                key="landing"
                className="landing"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <div className="hero">
                  <motion.div
                    className="eyebrow"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 }}
                  >
                    <span className="status-dot" /> YOUR CODEBASE, IN CONTEXT
                  </motion.div>
                  <motion.h1
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.12 }}
                  >
                    Understand any
                    <br />
                    <span>codebase.</span>
                  </motion.h1>
                  <motion.p
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                  >
                    Go from unfamiliar code to confident answers. Ask questions
                    and follow every answer back to its source.
                  </motion.p>
                  <motion.div
                    className="landing-command"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.28 }}
                  >
                    {repoPanel}
                  </motion.div>
                  {sessionLoading && (
                    <p className="session-note" role="status">
                      Checking your session…
                    </p>
                  )}
                  {sessionMessage && (
                    <p className="inline-error" role="alert">
                      {sessionMessage}{" "}
                      <button
                        onClick={() => {
                          setSignedOut(false);
                          void refreshUser();
                        }}
                      >
                        Retry
                      </button>
                    </p>
                  )}
                </div>
                <div className="landing-bottom">
                  <span>BUILT FOR THE CURIOUS</span>
                  <span>PUBLIC GITHUB REPOSITORIES</span>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="workspace"
                className="workspace"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <aside className="repo-column">{repoPanel}</aside>
                <Conversation
                  authenticated={!!user}
                  sessionLoading={sessionLoading}
                  sessionError={sessionMessage}
                  ready={status?.state === "READY" && !historyError && !!thread}
                  question={question}
                  setQuestion={setQuestion}
                  submit={handleAsk}
                  asking={askingRepo === activeRepo}
                  thread={visibleThread}
                  historyLoading={!!activeRepo && historyLoading}
                  historyError={historyError ? message(historyError) : ""}
                  onRetryHistory={() => void refreshHistory()}
                  error={askError?.repo === activeRepo ? askError.text : ""}
                  activeRepo={activeRepo}
                  asksLeft={user.asksLeft}
                  onSource={(source, repo) =>
                    setSelectedSource({ source, repo })
                  }
                />
                <CitationInspector
                  selection={selectedSource}
                  onClose={() => setSelectedSource(null)}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </Shell>
    </MotionConfig>
  );
}
