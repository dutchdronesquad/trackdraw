import { useEffect, useState, type SubmitEvent } from "react";
import {
  ArrowUpRight,
  Bug,
  Globe,
  Handshake,
  HelpCircle,
  Lightbulb,
  Lock,
  Mail,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  buildContactEmailUrl,
  contactEmail,
  isPublicTopic,
  type ContactTopic,
} from "@/lib/contact";
import { buildFeedbackIssueUrl } from "@/lib/feedback";
import { cn } from "@/lib/utils";

const topics: { key: ContactTopic; icon: LucideIcon }[] = [
  { key: "bug", icon: Bug },
  { key: "idea", icon: Lightbulb },
  { key: "question", icon: HelpCircle },
  { key: "collaboration", icon: Handshake },
  { key: "account", icon: ShieldCheck },
];

/** Prepares a GitHub issue or an email. TrackDraw itself sends and stores nothing. */
export function ContactForm() {
  const t = useTranslations("landing.contact.form");
  const [topic, setTopic] = useState<ContactTopic>("bug");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">(
    "idle"
  );
  const publicTopic = isPublicTopic(topic);
  const NoteIcon = publicTopic ? Globe : Lock;

  useEffect(() => {
    if (copyStatus !== "copied") return;
    const timeout = window.setTimeout(() => setCopyStatus("idle"), 2000);
    return () => window.clearTimeout(timeout);
  }, [copyStatus]);

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = event.nativeEvent.submitter as HTMLButtonElement | null;
    const action = submitter?.value;

    if (action === "copy") {
      try {
        await navigator.clipboard.writeText(
          `${subject.trim()}\n\n${message.trim()}`
        );
        setCopyStatus("copied");
      } catch {
        setCopyStatus("failed");
      }
    } else if (isPublicTopic(topic) && action !== "email") {
      window.open(
        buildFeedbackIssueUrl({
          category: topic,
          title: subject,
          details: message,
        }),
        "_blank",
        "noopener,noreferrer"
      );
    } else {
      window.location.href = buildContactEmailUrl(subject, message);
    }
  };

  return (
    <form
      onSubmit={submit}
      aria-label={t("title")}
      className="border-border/60 bg-card relative rounded-2xl border p-5 shadow-[0_24px_60px_-28px_rgb(2_6_23/0.35)] sm:p-7"
    >
      <fieldset>
        <legend className="text-sm font-medium">{t("topicLabel")}</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {topics.map(({ key, icon: Icon }) => (
            <label
              key={key}
              className={cn(
                "has-focus-visible:ring-ring flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm transition-colors has-focus-visible:ring-2 sm:min-h-10",
                key === topic
                  ? "border-brand-primary/40 bg-brand-primary/10 text-brand-primary-text font-medium"
                  : "border-border/70 text-muted-foreground hover:text-foreground"
              )}
            >
              <input
                type="radio"
                name="contact-topic"
                value={key}
                checked={key === topic}
                onChange={() => setTopic(key)}
                className="sr-only"
              />
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              {t(`topics.${key}.label`)}
            </label>
          ))}
        </div>
      </fieldset>

      <label
        htmlFor="contact-subject"
        className="mt-6 block text-sm font-medium"
      >
        {t("subject")}
      </label>
      <Input
        id="contact-subject"
        required
        maxLength={160}
        value={subject}
        onChange={(event) => setSubject(event.target.value)}
        placeholder={t(`topics.${topic}.subject`)}
        className="dark:border-foreground/20 mt-2 h-11"
      />

      <label
        htmlFor="contact-message"
        className="mt-5 block text-sm font-medium"
      >
        {t("message")}
      </label>
      <textarea
        id="contact-message"
        required
        maxLength={1500}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        placeholder={t(`topics.${topic}.message`)}
        className="border-input dark:border-foreground/20 placeholder:text-muted-foreground focus-visible:ring-ring mt-2 block min-h-32 w-full resize-y rounded-md border bg-transparent px-3 py-2.5 text-base leading-6 shadow-sm focus-visible:ring-1 focus-visible:outline-none md:text-sm"
      />

      <p className="text-muted-foreground mt-4 flex gap-2.5 text-sm leading-6 sm:min-h-12">
        <NoteIcon aria-hidden="true" className="mt-1 size-4 shrink-0" />
        <span>
          {publicTopic
            ? t("publicNote")
            : t("privateNote", { email: contactEmail })}
        </span>
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          size="lg"
          className="bg-brand-primary-solid hover:bg-brand-primary-solid/90 h-11 rounded-full px-6 text-white shadow-md shadow-[#1E93DB]/20 max-sm:w-full"
        >
          {publicTopic ? t("openGitHub") : t("openEmail")}
          {publicTopic ? (
            <ArrowUpRight aria-hidden="true" />
          ) : (
            <Mail aria-hidden="true" />
          )}
        </Button>
        <Button
          type="submit"
          value={publicTopic ? "email" : "copy"}
          variant="ghost"
          size="lg"
          className="h-11 rounded-full px-5 max-sm:w-full"
        >
          {publicTopic
            ? t("emailInstead")
            : copyStatus === "copied"
              ? t("messageCopied")
              : t("copyMessage")}
        </Button>
      </div>
      <p
        role="status"
        className={cn(
          copyStatus === "failed" ? "text-destructive mt-3 text-sm" : "sr-only"
        )}
      >
        {copyStatus === "failed"
          ? t("copyFailed")
          : copyStatus === "copied"
            ? t("messageCopied")
            : ""}
      </p>

      {topic === "bug" ? (
        <p className="border-border/60 text-muted-foreground mt-6 border-t pt-4 text-sm leading-6">
          {t("studioHint")}
        </p>
      ) : null}
    </form>
  );
}
