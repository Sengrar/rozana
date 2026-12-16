import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { Bi } from "@/components/bi";
import { MigrationNotice } from "@/components/migration-notice";
import { Sheet, SheetSection } from "@/components/sheet";
import { SignOutButton } from "@/components/sign-out-button";
import { buttonClass } from "@/components/ui";
import { loginLabel } from "@/lib/auth/logins";
import { roleLabels } from "@/lib/auth/roles";
import { getViewer } from "@/lib/auth/viewer";
import { APP_NAME } from "@/lib/brand";
import { isMigrationMissing, PEOPLE_MIGRATION } from "@/lib/migrations";
import { createClient } from "@/lib/supabase/server";

import { ChoosePasswordForm, JoinShopForm } from "./join-forms";

export const metadata: Metadata = {
  title: "Join",
  robots: { index: false, follow: false },
  // This page's address holds the secret: never tell it to another site.
  referrer: "no-referrer",
};

/**
 * Where a person's link leads: to choose their first password and join a
 * shop, or to choose a new one. Looking at the page changes nothing, so the
 * preview WhatsApp makes of a link does not use it up.
 */
export default async function JoinPage(props: PageProps<"/join/[token]">) {
  const { token } = await props.params;
  const here = `/join/${token}`;
  const supabase = await createClient();
  const [viewer, { data, error }] = await Promise.all([
    getViewer(),
    supabase.rpc("read_person_link", { p_token: token }),
  ]);

  if (isMigrationMissing(error)) {
    return (
      <Page title={<Bi hi="लिंक" en="Link" />}>
        <MigrationNotice file={PEOPLE_MIGRATION} />
      </Page>
    );
  }
  if (error) throw new Error(`Could not read the link: ${error.message}`);

  const link = data[0];
  if (!link) {
    return (
      <Page title={<Bi hi="यह लिंक अब काम नहीं करता" en="Link expired" />}>
        <p>
          <Bi
            hi="लिंक एक ही बार चलता है, और कुछ दिन में ख़त्म हो जाता है। दुकान के मालिक से नया लिंक माँगें।"
            en="A link works once, and ends after a few days. Ask the shop's owner for a new one."
            layout="stack"
          />
        </p>
        <p>
          <Bi
            hi="पासवर्ड बना चुके हैं? तो सीधे लॉग इन करें।"
            en="Already chose your password? Just log in."
            layout="stack"
          />
        </p>
        <Link
          href={viewer ? "/start" : "/login"}
          className={buttonClass("primary", "w-full")}
        >
          {viewer ? (
            <Bi hi="आगे बढ़ें" en="Continue" />
          ) : (
            <Bi hi="लॉग इन करें" en="Log in" />
          )}
        </Link>
      </Page>
    );
  }

  const login = loginLabel(link.login);

  if (link.kind === "password") {
    const someoneElse = viewer !== null && viewer.login !== link.login;
    return (
      <Page title={<Bi hi="नया पासवर्ड" en="New password" />}>
        <p className="text-lg font-semibold">{link.person_name}</p>
        {someoneElse ? (
          <>
            <LoggedInAs login={loginLabel(viewer.login)} />
            <SignOutButton
              to={here}
              label={{
                hi: "उन्हें लॉग आउट करके आगे बढ़ें",
                en: "Log them out and go on",
              }}
              className="w-full"
            />
          </>
        ) : (
          <ChoosePasswordForm token={token} login={login} isNew={false} />
        )}
      </Page>
    );
  }

  const role = roleLabels[link.role];
  const logInToJoin = `/login?next=${encodeURIComponent(here)}`;
  return (
    <Page title={<span className="break-words">{link.shop_name}</span>}>
      <p>
        <span className="block text-lg font-semibold">{link.person_name}</span>
        <Bi
          hi={`आपको इस दुकान में जोड़ा गया है। काम: ${role.hi}`}
          en={`You were added to this shop. Role: ${role.en}`}
          layout="stack"
        />
      </p>

      {viewer ? (
        // Most often the admin, trying the link on their own phone.
        <>
          <LoggedInAs login={loginLabel(viewer.login)} />
          <JoinShopForm token={token} />
          <SignOutButton
            to={here}
            label={{
              hi: "लॉग आउट करके आगे बढ़ें",
              en: "Log out and go on",
            }}
            className="w-full"
          />
        </>
      ) : link.has_login ? (
        <>
          <p>
            <Bi
              hi={`${login} से आपका लॉगिन पहले से है। उसी पासवर्ड से लॉग इन करें, फिर दुकान से जुड़ें।`}
              en={`You already have a login with ${login}. Log in with that password, then join the shop.`}
              layout="stack"
            />
          </p>
          <Link href={logInToJoin} className={buttonClass("primary", "w-full")}>
            <Bi hi="लॉग इन करें" en="Log in" />
          </Link>
        </>
      ) : (
        <>
          <ChoosePasswordForm token={token} login={login} isNew />
          <Link
            href={logInToJoin}
            className="inline-flex min-h-12 items-center text-sm text-action underline"
          >
            <Bi
              hi="पहले से लॉगिन है? लॉग इन करके जुड़ें"
              en="Already have a login? Log in to join"
              layout="stack"
            />
          </Link>
        </>
      )}
    </Page>
  );
}

function Page({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-6 sm:py-10">
      <Sheet>
        <SheetSection
          as="header"
          className="border-b-4 border-double border-rule-strong"
        >
          <p className="text-sm text-ink-muted">{APP_NAME}</p>
          <h1 className="text-2xl font-bold">{title}</h1>
        </SheetSection>
        <SheetSection className="space-y-4">{children}</SheetSection>
      </Sheet>
    </main>
  );
}

function LoggedInAs({ login }: { login: string }) {
  return (
    <p>
      <span className="text-ink-muted">
        <Bi
          hi="इस फ़ोन पर पहले से लॉग इन हैं:"
          en="Already logged in on this phone:"
          layout="stack"
        />
      </span>
      <span className="block font-semibold break-all">{login}</span>
    </p>
  );
}
