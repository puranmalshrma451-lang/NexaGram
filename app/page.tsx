
"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import {
  Home,
  Search,
  Compass,
  Clapperboard,
  MessageCircle,
  Heart,
  PlusSquare,
  UserRound,
  LogOut,
  Bookmark,
  ImagePlus,
  Bell,
} from "lucide-react";

type Post = {
  id: string;
  user_id: string;
  caption: string;
  image_url: string | null;
  created_at: string;
  profiles: {
    username: string;
    full_name: string | null;
    avatar_url: string | null;
  } | null;
  likes: { user_id: string }[];
  comments: { id: string; body: string; user_id: string }[];
};

export default function HomePage() {
  const [session, setSession] = useState<any>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [caption, setCaption] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Loading NexaGramâ€¦");

  const load = useCallback(async () => {
    if (!supabase) {
      setMessage("Supabase is not configured.");
      return;
    }

    const { data: sessionData, error: sessionError } =
      await supabase.auth.getSession();

    if (sessionError) {
      setMessage(sessionError.message);
      return;
    }

    const currentSession = sessionData.session;
    setSession(currentSession);

    const { data, error } = await supabase
      .from("posts")
      .select(`
        id,
        user_id,
        caption,
        image_url,
        created_at,
        profiles!posts_user_id_fkey (
          username,
          full_name,
          avatar_url
        ),
        likes ( user_id ),
        comments ( id, body, user_id )
      `)
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
      return;
    }

    setPosts((data || []) as unknown as Post[]);

    if (currentSession) {
      const { data: savedRows, error: savedError } = await supabase
        .from("saved_posts")
        .select("post_id")
        .eq("user_id", currentSession.user.id);

      if (!savedError) {
        setSaved((savedRows || []).map((row) => row.post_id));
      }
    } else {
      setSaved([]);
    }

    setMessage("");
  }, []);

  useEffect(() => {
    if (!supabase) {
      setMessage("Supabase is not configured.");
      return;
    }

    load();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      load();
    });

    return () => subscription.unsubscribe();
  }, [load]);

  async function createPost(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!supabase || !session) {
      setMessage("Please log in to create a post.");
      return;
    }

    if (!caption.trim() && !selectedFile && !imageUrl.trim()) {
      setMessage("Please write a caption or select a photo.");
      return;
    }

    setBusy(true);
    setMessage("Sharing your postâ€¦");

    let finalImageUrl = imageUrl.trim() || null;

    if (selectedFile) {
      const extension = selectedFile.name.split(".").pop() || "jpg";
      const filePath = `${session.user.id}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("post-media")
        .upload(filePath, selectedFile);

      if (uploadError) {
        setBusy(false);
        setMessage(uploadError.message);
        return;
      }

      const { data } = supabase.storage
        .from("post-media")
        .getPublicUrl(filePath);

      finalImageUrl = data.publicUrl;
    }

    const { error } = await supabase.from("posts").insert({
      user_id: session.user.id,
      caption: caption.trim(),
      image_url: finalImageUrl,
    });

    setBusy(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setCaption("");
    setImageUrl("");
    setSelectedFile(null);
    setPreviewUrl("");
    setCreateOpen(false);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    setMessage("à¤ªà¥‹à¤¸à¥à¤Ÿ à¤¸à¤«à¤²à¤¤à¤¾à¤ªà¥‚à¤°à¥à¤µà¤• à¤¶à¥‡à¤¯à¤° à¤¹à¥‹ à¤—à¤ˆ!");
    await load();
  }

  async function toggleLike(post: Post) {
    if (!supabase || !session) {
      setMessage("Please log in to like posts.");
      return;
    }

    const alreadyLiked = post.likes?.some(
      (like) => like.user_id === session.user.id
    );

    const result = alreadyLiked
      ? await supabase
          .from("likes")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", session.user.id)
      : await supabase.from("likes").insert({
          post_id: post.id,
          user_id: session.user.id,
        });

    if (result.error) {
      setMessage(result.error.message);
    } else {
      await load();
    }
  }

  async function addComment(postId: string) {
    if (!supabase || !session) {
      setMessage("Please log in to comment.");
      return;
    }

    const body = window.prompt("Write your comment");

    if (!body?.trim()) return;

    const { error } = await supabase.from("comments").insert({
      post_id: postId,
      user_id: session.user.id,
      body: body.trim(),
    });

    if (error) {
      setMessage(error.message);
    } else {
      await load();
    }
  }

  async function toggleSave(postId: string) {
    if (!supabase || !session) {
      setMessage("Please log in to save posts.");
      return;
    }

    const isSaved = saved.includes(postId);

    const result = isSaved
      ? await supabase
          .from("saved_posts")
          .delete()
          .eq("post_id", postId)
          .eq("user_id", session.user.id)
      : await supabase.from("saved_posts").insert({
          post_id: postId,
          user_id: session.user.id,
        });

    if (result.error) {
      setMessage(result.error.message);
      return;
    }

    await load();
  }

  async function signOut() {
    if (!supabase) return;

    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage(error.message);
      return;
    }

    setSession(null);
    await load();
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          Nexa<span>Gram</span>
        </div>

        <nav>
          <Link className="active" href="/">
            <Home /> Home
          </Link>
          <Link href="/explore">
            <Search /> Search / Explore
          </Link>
          <Link href="/stories">
            <Compass /> Stories
          </Link>
          <Link href="/reels">
            <Clapperboard /> Reels
          </Link>
          <Link href="/messages">
            <MessageCircle /> Messages
          </Link>
          <Link href="/notifications">
            <Bell /> Notifications
          </Link>
          <button type="button" className="createNav" onClick={() => setCreateOpen(true)}>
            <PlusSquare /> Create
          </button>
          <Link href="/profile">
            <UserRound /> Profile
          </Link>
          <Link href="/saved">
            <Bookmark /> Saved
          </Link>
        </nav>

        <button className="quiet" onClick={signOut}>
          <LogOut /> Sign out
        </button>
      </aside>

      <section className="main">
        <header className="mobileHead">
          <div className="brand">
            Nexa<span>Gram</span>
          </div>
          <Link className="iconBtn" href="/login">
            Log in
          </Link>
        </header>

        <div className="stories">
          {["Your story", "Explore", "Community", "Moments"].map(
            (name, i) => (
              <Link className="story" href="/stories" key={name}>
                <div className={"storyRing " + (i === 0 ? "own" : "")}>
                  <div>{i === 0 ? "+" : name[0]}</div>
                </div>
                <small>{name}</small>
              </Link>
            )
          )}
        </div>

        <div className="feedHead">
          <h2>Home</h2>
          <span>For you</span>
        </div>

        <button type="button" className="createTrigger" onClick={() => setCreateOpen(true)}>
  <PlusSquare /> Create a post
</button>

{createOpen && (
  <div className="modalOverlay" onClick={() => setCreateOpen(false)}>
    <div className="createModal" onClick={(e) => e.stopPropagation()}>
      <div className="modalHeader">
        <h2>Create new post</h2>
        <button type="button" onClick={() => setCreateOpen(false)}>×</button>
      </div>

      <form className="composer" onSubmit={createPost}>
        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Write a caption..."
        />

        <input
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          placeholder="Image URL (optional)"
        />

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          onChange={(e) => {
            const file = e.target.files?.[0] || null;
            setSelectedFile(file);
            setPreviewUrl(file ? URL.createObjectURL(file) : "");
          }}
          disabled={!session || busy}
        />

        {selectedFile && <small>{selectedFile.name}</small>}

        {previewUrl && (
          <div className="mediaPreview">
            {selectedFile?.type.startsWith("video/") ? (
              <video src={previewUrl} controls />
            ) : (
              <img src={previewUrl} alt="Post preview" />
            )}
          </div>
        )}

        <div className="composerFoot">
          <small>{session ? "Posting as " + session.user.email : "Login required"}</small>
          <button
            type="submit"
            disabled={busy || !session || (!caption.trim() && !selectedFile && !imageUrl.trim())}
          >
            {busy ? "Sharing..." : "Share post"}
          </button>
        </div>
      </form>
    </div>
  </div>
)}

        {message && <p className="notice">{message}</p>}

        {posts.length === 0 && !message && (
          <div className="empty">
            No posts yet. Be the first to share!
          </div>
        )}

        <div className="posts">
          {posts.map((post) => {
            const liked = post.likes?.some(
              (like) => like.user_id === session?.user?.id
            );

            const isSaved = saved.includes(post.id);
            const username =
              post.profiles?.username || "nexagram_user";

            return (
              <article className="post" key={post.id}>
                <div className="postTop">
                  <div className="avatar">
                    {username[0].toUpperCase()}
                  </div>

                  <div>
                    <b>@{username}</b>
                    <small>
                      {new Date(post.created_at).toLocaleString()}
                    </small>
                  </div>

                  <span className="dots">â€¢â€¢â€¢</span>
                </div>

                {post.image_url && (
  /\.(mp4|webm|mov|m4v)(\?|$)/i.test(post.image_url) ? (
    <video className="postImage" src={post.image_url} controls playsInline preload="metadata" />
  ) : (
    <img className="postImage" src={post.image_url} alt="Post media" />
  )
)}

                <div className="postActions">
                  <button
                    onClick={() => toggleLike(post)}
                    aria-label="Like"
                  >
                    <Heart
                      fill={liked ? "#ed4956" : "none"}
                      color={liked ? "#ed4956" : "currentColor"}
                    />
                  </button>

                  <button
                    onClick={() => addComment(post.id)}
                    aria-label="Comment"
                  >
                    <MessageCircle />
                  </button>

                  <button
                    onClick={() => toggleSave(post.id)}
                    aria-label="Save post"
                  >
                    <Bookmark
                      fill={isSaved ? "currentColor" : "none"}
                    />
                  </button>
                </div>

                <b className="likes">
                  {post.likes?.length || 0} likes
                </b>

                <p className="caption">
                  <b>@{username}</b> {post.caption}
                </p>

                <button
                  className="commentLink"
                  onClick={() => addComment(post.id)}
                >
                  View / add comments ({post.comments?.length || 0})
                </button>
              </article>
            );
          })}
        </div>
      </section>

      <aside className="rightbar">
        <div className="account">
          <div className="avatar large">
            {session?.user?.email?.[0]?.toUpperCase() || "N"}
          </div>

          <div>
            <b>{session?.user?.email || "Welcome to NexaGram"}</b>
            <small>
              {session ? "Your account" : "Join the community"}
            </small>
          </div>
        </div>

        <div className="suggest">
          <b>New to NexaGram?</b>
          <p>
            Create an account to follow people, share posts and connect.
          </p>

          <Link className="primary full" href="/signup">
            Sign up
          </Link>

          <Link className="loginLink" href="/login">
            Already have an account? Log in
          </Link>
        </div>

        <small className="muted">
          About Â· Help Â· Privacy Â· Terms
        </small>
        <small className="muted">Â© 2026 NEXAGRAM</small>
      </aside>
    </main>
  );
}









