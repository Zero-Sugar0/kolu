"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  VoiceSelector,
  VoiceSelectorAccent,
  VoiceSelectorAge,
  VoiceSelectorBullet,
  VoiceSelectorContent,
  VoiceSelectorDescription,
  VoiceSelectorEmpty,
  VoiceSelectorGender,
  VoiceSelectorGroup,
  VoiceSelectorInput,
  VoiceSelectorItem,
  VoiceSelectorList,
  VoiceSelectorName,
  VoiceSelectorPreview,
  VoiceSelectorTrigger,
} from "@/components/ai-elements/voice-selector";
import { Button } from "@/components/ui/button";
import { VOICE_OPTIONS, type VoiceOption } from "@/lib/voice/options";
import { groupVoices } from "@/lib/voice/voice-groups";

type Voice = VoiceOption;

// The picker shows the Deepgram voices. Each sample is played from the server,
// which keeps the audio after the first request, so the same voice sounds the same
// every time.
// The accents the component draws a flag for. Other accents are shown as their label.
const FLAGGED_ACCENTS = [
  "american",
  "australian",
  "british",
  "canadian",
  "indian",
  "irish",
] as const;

function AccentMark({ voice }: { voice: Voice }) {
  if ((FLAGGED_ACCENTS as readonly string[]).includes(voice.accent)) {
    return (
      <VoiceSelectorAccent
        value={voice.accent as (typeof FLAGGED_ACCENTS)[number]}
      />
    );
  }
  return (
    <span className="text-muted-foreground text-xs">
      {voice.accentLabel ?? voice.accent}
    </span>
  );
}

export function VoicePicker({
  id,
  onChange,
  value,
  voices = VOICE_OPTIONS,
}: {
  id?: string;
  onChange: (voice: string) => void;
  value: string;
  // The voices to offer. Defaults to every voice; a surface that only accepts
  // some of them passes its own list.
  voices?: readonly VoiceOption[];
}) {
  const [open, setOpen] = useState(false);
  const [playingVoice, setPlayingVoice] = useState<string | null>(null);
  const [loadingVoice, setLoadingVoice] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stop = useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlayingVoice(null);
    setLoadingVoice(null);
  }, []);

  // Stop any sample when the picker closes or the editor unmounts.
  useEffect(() => {
    if (!open) {
      stop();
    }
    return stop;
  }, [open, stop]);

  const handlePreview = useCallback(
    (voiceId: string) => {
      if (playingVoice === voiceId || loadingVoice === voiceId) {
        stop();
        return;
      }
      stop();

      const audio = new Audio(`/api/voice/preview/${voiceId}`);
      audioRef.current = audio;
      setLoadingVoice(voiceId);

      audio.onended = () => setPlayingVoice(null);
      audio.onerror = () => {
        setLoadingVoice(null);
        setPlayingVoice(null);
        toast.error("This voice can't be played right now. Try again shortly.");
      };
      audio.play().then(
        () => {
          setLoadingVoice(null);
          setPlayingVoice(voiceId);
        },
        () => {
          setLoadingVoice(null);
          setPlayingVoice(null);
          toast.error(
            "This voice can't be played right now. Try again shortly."
          );
        }
      );
    },
    [loadingVoice, playingVoice, stop]
  );

  const handleSelect = useCallback(
    (voiceId: string) => {
      onChange(voiceId);
      setOpen(false);
    },
    [onChange]
  );

  const selected = voices.find((voice) => voice.id === value);
  const voiceGroups = groupVoices(voices);

  return (
    <VoiceSelector onOpenChange={setOpen} open={open}>
      <VoiceSelectorTrigger asChild>
        <Button className="w-full justify-start" id={id} variant="outline">
          {selected ? (
            <>
              <VoiceSelectorName>{selected.label}</VoiceSelectorName>
              <AccentMark voice={selected} />
              <VoiceSelectorBullet />
              <VoiceSelectorAge>{selected.age}</VoiceSelectorAge>
              <VoiceSelectorBullet />
              <VoiceSelectorGender value={selected.gender} />
            </>
          ) : (
            <span className="flex-1 text-left text-sm">Choose a voice…</span>
          )}
        </Button>
      </VoiceSelectorTrigger>
      <VoiceSelectorContent className="max-w-md">
        <VoiceSelectorInput placeholder="Search voices…" />
        <VoiceSelectorList>
          <VoiceSelectorEmpty>No voices found.</VoiceSelectorEmpty>
          {voiceGroups.map((group) => (
            <VoiceSelectorGroup heading={group.heading} key={group.heading}>
              {group.voices.map((voice) => (
                <VoicePickerItem
                  key={`${group.heading}-${voice.id}`}
                  loadingVoice={loadingVoice}
                  onPreview={handlePreview}
                  onSelect={handleSelect}
                  playingVoice={playingVoice}
                  voice={voice}
                />
              ))}
            </VoiceSelectorGroup>
          ))}
        </VoiceSelectorList>
      </VoiceSelectorContent>
    </VoiceSelector>
  );
}

const VoicePickerItem = memo(
  ({
    loadingVoice,
    onPreview,
    onSelect,
    playingVoice,
    voice,
  }: {
    loadingVoice: string | null;
    onPreview: (id: string) => void;
    onSelect: (id: string) => void;
    playingVoice: string | null;
    voice: Voice;
  }) => {
    const handleSelect = useCallback(
      () => onSelect(voice.id),
      [onSelect, voice.id]
    );
    const handlePlay = useCallback(
      () => onPreview(voice.id),
      [onPreview, voice.id]
    );
    return (
      <VoiceSelectorItem
        className="items-start"
        keywords={[
          voice.accent,
          voice.gender,
          ...(voice.description ? [voice.description] : []),
        ]}
        onSelect={handleSelect}
        value={voice.id}
      >
        <VoiceSelectorPreview
          loading={loadingVoice === voice.id}
          onPlay={handlePlay}
          playing={playingVoice === voice.id}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <VoiceSelectorName>{voice.label}</VoiceSelectorName>
            <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
              <AccentMark voice={voice} />
              <VoiceSelectorBullet />
              <VoiceSelectorGender value={voice.gender} />
              {voice.age ? (
                <>
                  <VoiceSelectorBullet />
                  <VoiceSelectorAge>{voice.age}</VoiceSelectorAge>
                </>
              ) : null}
            </span>
          </div>
          {voice.description ? (
            <VoiceSelectorDescription>
              {voice.description}
            </VoiceSelectorDescription>
          ) : null}
        </div>
      </VoiceSelectorItem>
    );
  }
);
VoicePickerItem.displayName = "VoicePickerItem";
