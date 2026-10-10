"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

type FieldId = "name" | "email" | "phone" | "username" | "dob";
type Values = Record<FieldId, string>;

type Field = {
  id: FieldId;
  label: string;
  desc: string;
  editDesc: string;
  placeholder: string;
  hint: string;
  type: "text" | "email" | "tel" | "date";
  max?: number;
  validate: (v: string) => string | null;
};

const personal: Field[] = [
  {
    id: "name",
    label: "Full Name",
    desc: "Your name across Nimbus and your profile.",
    editDesc: "This is shown on your profile and to friends.",
    placeholder: "Enter your full name",
    hint: "2–40 characters.",
    type: "text",
    max: 40,
    validate: (v) => (v.trim().length < 2 ? "Name must be at least 2 characters." : null),
  },
  {
    id: "email",
    label: "Email Address",
    desc: "Used for account sign-in and notifications.",
    editDesc: "We'll send a verification link to the new address.",
    placeholder: "you@example.com",
    hint: "Use an email you can access.",
    type: "email",
    validate: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? null : "Enter a valid email address."),
  },
  {
    id: "phone",
    label: "Phone Number",
    desc: "Add a phone number to your account.",
    editDesc: "Used for account recovery and 2FA codes.",
    placeholder: "+91 98765 43210",
    hint: "Include your country code.",
    type: "tel",
    max: 16,
    validate: (v) => (/^\+?[\d\s-]{10,16}$/.test(v) ? null : "Enter a valid phone number."),
  },
];

const account: Field[] = [
  {
    id: "username",
    label: "Username",
    desc: "Your unique identity across Nimbus.",
    editDesc: "This will be visible to other Nimbus users.",
    placeholder: "Choose a username",
    hint: "3–20 characters. Use letters, numbers and underscores.",
    type: "text",
    max: 20,
    validate: (v) => (/^\w{3,20}$/.test(v) ? null : "3–20 characters: letters, numbers and underscores only."),
  },
  {
    id: "dob",
    label: "Date of Birth",
    desc: "Help us personalize your experience.",
    editDesc: "Only used to tailor age-appropriate content.",
    placeholder: "",
    hint: "You must be at least 13 to use Nimbus.",
    type: "date",
    validate: (v) => {
      if (!v) return "Choose a date.";
      const age = (Date.now() - new Date(v).getTime()) / (365.25 * 864e5);
      return age < 13 ? "You must be at least 13 years old." : null;
    },
  },
];

const outlineBtn =
  "flex h-[30px] items-center justify-center gap-1.5 rounded-md bg-black/5 px-3 text-xs text-[#F5F6F5] outline outline-1 -outline-offset-1 outline-white/80 transition-colors hover:bg-white/5 hover:outline-brand";
const redBtn = "flex items-center justify-center rounded-md bg-[#ED0C0C] px-3 font-bold text-[#F5F6F5] shadow-[0_0_50px_2px_rgba(237,12,12,0.28)] transition-all hover:brightness-110 disabled:opacity-40 disabled:shadow-none";
const greenBtn = "flex items-center justify-center rounded-md bg-brand px-3 font-bold text-[#F5F6F5] outline outline-1 -outline-offset-1 outline-brand transition-all hover:brightness-110 disabled:opacity-40";

const display = (f: Field, v: string) =>
  !v ? "" : f.type === "date" ? new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : v;

function FieldRow({ field, value, editing, onEdit, onCancel, onSave }: { field: Field; value: string; editing: boolean; onEdit: () => void; onCancel: () => void; onSave: (v: string) => void }) {
  const [input, setInput] = useState(value);
  const [touched, setTouched] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const error = field.validate(input);

  useEffect(() => {
    if (editing) ref.current?.focus();
  }, [editing]);

  if (!editing) {
    return (
      <div className="flex min-h-[76px] flex-wrap items-center gap-x-6 gap-y-2 rounded-lg bg-[#101311] p-4 outline outline-1 -outline-offset-1 outline-[#282D29] transition-colors hover:outline-[#3a413b]">
        <div className="flex w-full flex-col gap-1 sm:w-[250px]">
          <span className="text-[13px] font-bold text-[#F5F6F5]">{field.label}</span>
          <span className="text-[11px] leading-[15px] text-[#9AA29C]">{field.desc}</span>
        </div>
        <span className={`min-w-0 flex-1 truncate text-[13px] ${value ? "text-[#F5F6F5]" : "text-[#9AA29C]"}`}>{display(field, value) || "Not added"}</span>
        <button
          type="button"
          onClick={() => {
            setInput(value);
            setTouched(false);
            onEdit();
          }}
          className={`${outlineBtn} font-bold`}
        >
          {value || field.id === "username" ? "Edit" : "Add"}
        </button>
      </div>
    );
  }

  const showError = touched && error;

  return (
    <form
      className="flex animate-[fade-in_300ms_cubic-bezier(0.16,1,0.3,1)_both] flex-wrap items-start gap-x-6 gap-y-3 rounded-lg bg-[#141715] p-4 outline outline-1 -outline-offset-1 outline-[#282D29]"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (!error) onSave(input.trim());
      }}
    >
      <div className="flex w-full flex-col gap-1 sm:w-[250px]">
        <span className="flex items-center gap-2">
          <span className="text-[13px] font-bold text-[#F5F6F5]">{field.label}</span>
          <span className="animate-pulse text-[10px] tracking-wide text-[#4ADE80]">EDITING</span>
        </span>
        <span className="text-[11px] leading-[15px] text-[#9AA29C]">{field.editDesc}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <label className={`flex h-[38px] items-center gap-2 rounded-md bg-black px-3 outline outline-1 -outline-offset-1 transition-colors ${showError ? "outline-[#ED0C0C]" : "outline-brand"}`}>
          <input
            ref={ref}
            type={field.type}
            value={input}
            maxLength={field.max}
            placeholder={field.placeholder}
            aria-label={field.label}
            aria-invalid={!!showError}
            onChange={(e) => setInput(e.target.value)}
            onBlur={() => setTouched(true)}
            onKeyDown={(e) => e.key === "Escape" && onCancel()}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-[#F5F6F5] outline-none placeholder:text-[#717A73] [color-scheme:dark]"
          />
          {field.max && (
            <span className="shrink-0 text-[11px] text-[#9AA29C] tabular-nums">
              {input.length} / {field.max}
            </span>
          )}
        </label>
        <p className={`flex items-center gap-1.5 text-[10px] leading-[14px] ${showError ? "text-[#ED0C0C]" : "text-[#9AA29C]"}`}>
          <svg viewBox="0 0 12 12" className="size-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="6" cy="6" r="5" />
            <path d="M6 5.5v3M6 3.6v.01" />
          </svg>
          {showError || field.hint}
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className={`${redBtn} h-[30px] text-xs`}>
            Cancel
          </button>
          <button type="submit" className={`${greenBtn} h-[30px] text-xs`}>
            Save
          </button>
        </div>
      </div>
    </form>
  );
}

function Section({ title, desc, children, tinted }: { title: string; desc: string; children: React.ReactNode; tinted?: boolean }) {
  return (
    <section className={`flex flex-col gap-5 border-b border-[#282D29] p-5 last:border-b-0 sm:p-7 lg:flex-row lg:gap-8 ${tinted ? "bg-[#141715]" : ""}`}>
      <div className="flex shrink-0 flex-col gap-2 lg:w-[210px]">
        <h2 className="text-base font-bold text-[#F5F6F5]">{title}</h2>
        <p className="text-xs leading-[18px] text-[#9AA29C]">{desc}</p>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">{children}</div>
    </section>
  );
}

type ClerkUser = NonNullable<ReturnType<typeof useUser>["user"]>;

const valuesFrom = (user: ClerkUser): Values => {
  const meta = user.unsafeMetadata as { phone?: string; dob?: string };
  return {
    name: user.fullName ?? "",
    email: user.primaryEmailAddress?.emailAddress ?? "",
    phone: user.primaryPhoneNumber?.phoneNumber ?? meta.phone ?? "",
    username: user.username ?? "",
    dob: meta.dob ?? "",
  };
};

const clerkError = (err: unknown) =>
  (err as { errors?: { longMessage?: string; message?: string }[] })?.errors?.[0]?.longMessage ??
  (err as { errors?: { message?: string }[] })?.errors?.[0]?.message ??
  "Something went wrong. Please try again.";

export function AccountSettings() {
  const { user, isLoaded } = useUser();

  if (!isLoaded || !user) {
    return (
      <div className="flex animate-pulse flex-col gap-3 rounded-md bg-[#1E1E1E] p-6" aria-busy>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[76px] rounded-lg bg-white/5" />
        ))}
      </div>
    );
  }

  return <AccountForm key={user.id} user={user} />;
}

function AccountForm({ user }: { user: ClerkUser }) {
  const { openUserProfile } = useClerk();
  const initial = valuesFrom(user);
  const [saved, setSaved] = useState<Values>(initial);
  const [draft, setDraft] = useState<Values>(initial);
  const [editing, setEditing] = useState<FieldId | null>(null);
  const [avatar, setAvatar] = useState<string | null>(user.hasImage ? user.imageUrl : null);
  const [avatarFile, setAvatarFile] = useState<File | null | undefined>(undefined);
  const [status, setStatus] = useState<{ kind: "idle" | "saving" | "saved" } | { kind: "error"; message: string }>({ kind: "idle" });
  const fileRef = useRef<HTMLInputElement>(null);

  const dirty = avatarFile !== undefined || (Object.keys(draft) as FieldId[]).some((k) => draft[k] !== saved[k]);
  const saving = status.kind === "saving";

  useEffect(() => {
    if (status.kind !== "saved") return;
    const t = setTimeout(() => setStatus({ kind: "idle" }), 2500);
    return () => clearTimeout(t);
  }, [status.kind]);

  const save = async () => {
    setStatus({ kind: "saving" });
    try {
      const [firstName, ...rest] = draft.name.trim().split(/\s+/);
      await user.update({
        firstName,
        lastName: rest.join(" "),
        ...(draft.username !== saved.username && { username: draft.username || undefined }),
        unsafeMetadata: { ...user.unsafeMetadata, phone: draft.phone, dob: draft.dob },
      });
      if (avatarFile !== undefined) await user.setProfileImage({ file: avatarFile });
      await user.reload();
      setSaved(draft);
      setAvatarFile(undefined);
      setAvatar(user.hasImage ? user.imageUrl : null);
      setEditing(null);
      setStatus({ kind: "saved" });
    } catch (err) {
      setStatus({ kind: "error", message: clerkError(err) });
    }
  };

  const renderField = (f: Field) => (
    <FieldRow
      key={f.id}
      field={f}
      value={draft[f.id]}
      editing={editing === f.id}
      onEdit={() => (f.id === "email" ? openUserProfile() : setEditing(f.id))}
      onCancel={() => setEditing(null)}
      onSave={(v) => {
        setDraft((d) => ({ ...d, [f.id]: v }));
        setEditing(null);
      }}
    />
  );

  return (
    <div className="relative animate-[slide-in_600ms_cubic-bezier(0.16,1,0.3,1)_both] overflow-hidden rounded-md bg-[#1E1E1E] p-2.5">
      <div className="overflow-hidden rounded">
        <Section title="Profile" desc="This is how your profile appears across Nimbus." tinted>
          <div className="flex flex-wrap items-center gap-6 sm:gap-8">
            <div className="relative size-[88px] shrink-0 overflow-hidden rounded-[10.5px] bg-[#101311] ring-1 ring-white/10">
              {avatar ? (
                <Image src={avatar} alt="Profile picture" fill sizes="88px" unoptimized={avatar.startsWith("blob:")} className="animate-[fade-in_400ms_both] object-cover object-top" />
              ) : (
                <span className="flex h-full items-center justify-center text-2xl font-bold text-[#9AA29C]">
                  {draft.name
                    .split(" ")
                    .map((p) => p[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <div className="flex flex-col gap-[3px]">
                <span className="text-lg font-bold text-[#F5F6F5]">{draft.name}</span>
                <span className="text-xs text-[#9AA29C]">{draft.email}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => fileRef.current?.click()} className={outlineBtn}>
                  <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
                  </svg>
                  Change
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAvatar(null);
                    setAvatarFile(null);
                  }}
                  disabled={!avatar} className={`${outlineBtn} disabled:opacity-40`}>
                  <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                  </svg>
                  Remove
                </button>
                <span className="text-[11px] text-[#9AA29C]">JPG, PNG or WebP. Max size 5 MB.</span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file || file.size > 5 * 1024 * 1024) return;
                    setAvatar(URL.createObjectURL(file));
                    setAvatarFile(file);
                  }}
                />
              </div>
            </div>
          </div>
        </Section>

        <Section title="Personal Information" desc="Your personal details and contact information.">
          {personal.map(renderField)}
        </Section>

        <Section title="Account Information" desc="Additional details to personalize your experience.">
          {account.map(renderField)}
        </Section>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#282D29] bg-[#141715] px-5 py-5 sm:px-7">
          <span className="flex items-center gap-2 text-[11px] text-[#9AA29C]">
            <svg viewBox="0 0 14 14" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="2.5" y="6" width="9" height="6.5" rx="1" />
              <path d="M4.5 6V4.5a2.5 2.5 0 0 1 5 0V6" />
            </svg>
            {status.kind === "saved" ? (
              <span className="text-brand">✓ Changes saved to your account</span>
            ) : status.kind === "error" ? (
              <span className="text-[#ED0C0C]">{status.message}</span>
            ) : (
              "Your personal information stays private."
            )}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!dirty || saving}
              onClick={() => {
                setDraft(saved);
                setAvatar(user.hasImage ? user.imageUrl : null);
                setAvatarFile(undefined);
                setEditing(null);
                setStatus({ kind: "idle" });
              }}
              className={`${redBtn} h-9 w-[120px] text-[13px]`}
            >
              Cancel
            </button>
            <button type="button" disabled={!dirty || saving} onClick={save} className={`${greenBtn} h-9 gap-2 px-4 text-[13px]`}>
              {saving && <span className="size-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />}
              {saving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
