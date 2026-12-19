import Link from "next/link";
import type { ReactNode } from "react";

import { Bi } from "@/components/bi";
import { Sheet, SheetSection } from "@/components/sheet";
import { loginLabel } from "@/lib/auth/logins";
import { roleLabels } from "@/lib/auth/roles";
import type { Person, WorkRole } from "@/lib/people";

import { MakeLinkButton, RemoveButton, SwitchButton } from "./person-buttons";
import { AddPersonForm, EditPersonForm } from "./person-form";

/** The page for a new person, or for someone on the list. */
export function PersonPage({
  shopSlug,
  roles,
  firstChoice,
  person,
}: {
  shopSlug: string;
  roles: WorkRole[];
  /** The role a new person starts with, when that is already clear. */
  firstChoice?: WorkRole;
  person?: Person;
}) {
  return (
    <div className="space-y-2">
      <Link
        href={`/m/${shopSlug}/more/people`}
        className="inline-flex min-h-12 items-center underline"
      >
        <Bi hi="← सारे लोग" en="All people" />
      </Link>
      <Sheet>
        <SheetSection
          as="header"
          className="border-b-4 border-double border-rule-strong"
        >
          <h1 className="text-2xl font-bold break-words">
            {person ? person.name : <Bi hi="नया व्यक्ति" en="New person" />}
          </h1>
          {person && (
            <p className="text-ink-muted">
              <Bi
                hi={roleLabels[person.role].hi}
                en={roleLabels[person.role].en}
              />
              {person.login && (
                <span className="block">
                  <Bi hi="लॉग इन" en="Logs in with" />:{" "}
                  <span className="wrap-anywhere tabular-nums">
                    {loginLabel(person.login)}
                  </span>
                </span>
              )}
            </p>
          )}
        </SheetSection>

        {!person ? (
          <SheetSection>
            <AddPersonForm
              shopSlug={shopSlug}
              roles={roles}
              firstChoice={firstChoice}
            />
          </SheetSection>
        ) : person.can_manage ? (
          <KnownPerson shopSlug={shopSlug} roles={roles} person={person} />
        ) : (
          <SheetSection>
            {person.is_me ? (
              <>
                <Bi
                  hi="अपना काम या हक़ आप ख़ुद नहीं बदल सकते। अपना पासवर्ड यहाँ बदलें:"
                  en="You cannot change your own role. Change your password here:"
                  layout="stack"
                />
                <Link
                  href="/account"
                  className="flex min-h-12 items-center text-action underline"
                >
                  <Bi hi="मेरा खाता" en="My account" />
                </Link>
              </>
            ) : (
              <Bi
                hi="दुकान के मालिक को सिर्फ़ हमारी टीम बदल सकती है। हमसे संपर्क करें।"
                en="Only our team can change an owner of the shop. Contact us."
                layout="stack"
              />
            )}
          </SheetSection>
        )}
      </Sheet>
    </div>
  );
}

function KnownPerson({
  shopSlug,
  roles,
  person,
}: {
  shopSlug: string;
  roles: WorkRole[];
  person: Person;
}) {
  const waiting = person.status === "waiting";

  return (
    <>
      {waiting && (
        <Block title={<Bi hi="जुड़ने का लिंक" en="Link to join" />}>
          <Bi
            hi="अभी इन्होंने अपना लिंक नहीं खोला है। लिंक खो गया या ख़त्म हो गया? नया बनाकर भेजें।"
            en="They have not opened their link yet. Lost or ended? Make a new one and send it."
            layout="stack"
          />
          <MakeLinkButton shopSlug={shopSlug} person={person} />
        </Block>
      )}
      {person.status === "active" && person.can_reset && (
        <Block title={<Bi hi="पासवर्ड भूल गए?" en="Forgot the password?" />}>
          <Bi
            hi="लिंक भेजें, वे ख़ुद नया पासवर्ड बना लेंगे। उनके बाकी फ़ोन एक घंटे के अंदर लॉग आउट हो जाएँगे।"
            en="Send a link and they choose a new one themselves. Their other phones will be logged out within an hour."
            layout="stack"
          />
          <MakeLinkButton shopSlug={shopSlug} person={person} />
        </Block>
      )}
      {person.status === "active" && !person.can_reset && (
        <Block title={<Bi hi="पासवर्ड भूल गए?" en="Forgot the password?" />}>
          <Bi
            hi="यह लॉगिन कहीं और भी चलता है, इसलिए नया पासवर्ड सिर्फ़ हमारी टीम दे सकती है। हमसे संपर्क करें।"
            en="This login is also used elsewhere, so only our team can give a new password. Contact us."
            layout="stack"
          />
        </Block>
      )}

      <Block title={<Bi hi="जानकारी बदलें" en="Change details" />}>
        <EditPersonForm shopSlug={shopSlug} roles={roles} person={person} />
      </Block>

      {waiting ? (
        <Block title={<Bi hi="ग़लती से जोड़ा?" en="Added by mistake?" />}>
          <RemoveButton shopSlug={shopSlug} person={person} />
        </Block>
      ) : (
        <Block
          title={
            person.status === "active" ? (
              <Bi hi="काम छोड़ दिया?" en="Left the job?" />
            ) : (
              <Bi hi="अभी बंद हैं" en="Switched off now" />
            )
          }
        >
          <Bi
            hi="बंद करने पर वे दुकान का ऐप नहीं खोल सकते। पुराने हिसाब में उनका नाम बना रहेगा।"
            en="Someone who is switched off cannot open the shop's app. Old records keep their name."
            layout="stack"
          />
          <SwitchButton shopSlug={shopSlug} person={person} />
        </Block>
      )}
    </>
  );
}

function Block({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <SheetSection className="space-y-3 border-b border-rule last:border-b-0">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </SheetSection>
  );
}
