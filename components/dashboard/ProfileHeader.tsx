"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import Image from "next/image";
import Link from "next/link";
import { dashArt, dashIcon, player } from "@/lib/dashboard";
import { Icon } from "../ui";

const ghost = "bg-white/[0.03] outline outline-1 -outline-offset-1 outline-white/10 transition-colors hover:outline-white/40";

export function ProfileHeader() {
  const { user, isLoaded } = useUser();
  const { openUserProfile } = useClerk();

  if (!isLoaded) {
    return (
      <div className="flex animate-pulse items-center gap-3" aria-busy>
        <div className="size-20 rounded-[11px] bg-white/10 sm:size-[91px]" />
        <div className="flex flex-col gap-2">
          <div className="h-6 w-40 rounded bg-white/10" />
          <div className="h-4 w-52 rounded bg-white/10" />
        </div>
      </div>
    );
  }

  const name = user?.fullName || user?.username || player.name;
  const email = user?.primaryEmailAddress?.emailAddress ?? player.email;
  const verified = user?.primaryEmailAddress?.verification?.status === "verified";
  const joined = user?.createdAt?.toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="relative shrink-0">
          <div className="relative size-20 overflow-hidden rounded-[11px] ring-1 ring-white/20 sm:size-[91px]">
            <Image key={user?.imageUrl} src={user?.imageUrl ?? dashArt.avatar} alt={name} fill sizes="91px" className="animate-[fade-in_400ms_both] object-cover object-top" />
          </div>
          <span className="absolute -right-1 -bottom-1 size-3.5 animate-pulse rounded-full border border-white bg-[#49B519]" title="Online" />
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="flex items-center gap-1.5 text-xl font-medium text-[#FAFAFA] sm:text-2xl">
            <span className="truncate">{name}</span>
            {verified && <span className="size-3 shrink-0 rounded-full bg-[#35B9E9]" title="Verified email" />}
          </h1>
          <p className="truncate text-sm text-[#AAA8A1] sm:text-base">{email}</p>
          <p className="flex flex-wrap gap-x-3 text-xs text-[#888]">
            {user?.username && <span>@{user.username}</span>}
            {joined && <span>Member since {joined}</span>}
          </p>
        </div>
      </div>
      <div className="flex gap-2.5">
        <button type="button" onClick={() => openUserProfile()} className={`flex h-8 items-center gap-1 rounded-md px-3.5 text-xs font-bold text-white ${ghost}`}>
          <Icon name={dashIcon("fluent_save-28-regular")} className="size-4" />
          Edit Profile
        </button>
        <Link href="/dashboard/settings/account" aria-label="Account settings" className={`flex size-8 items-center justify-center rounded-md text-[#D9D9D9] ${ghost}`}>
          <Icon name={dashIcon("akar-icons_more-horizontal")} className="size-4 rotate-90" />
        </Link>
      </div>
    </div>
  );
}
