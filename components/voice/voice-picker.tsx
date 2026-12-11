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
  VoiceSelectorInput,
  VoiceSelectorItem,
  VoiceSelectorList,
  VoiceSelectorName,
  VoiceSelectorPreview,
  VoiceSelectorTrigger,
} from "@/components/ai-elements/voice-selector";
import { Button } from "@/components/ui/button";
import { VOICE_OPTIONS } from "@/lib/voice/options";

type Voice = (typeof VOICE_OPTIONS)[number];

// The picker shows the Deepgram voices. Each sample is played from the server,
// which keeps the audio after the first request, so the same voice sounds the same
// every time.
export function VoicePicker({
  id,
  onChange,
  value,
}: {
  id?: string;
  onChange: (voice: string) => void;
  value: string;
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

  const selected = VOICE_OPTIONS.find((voice) => voice.id === value);

  return (
    <VoiceSelector onOpenChange={setOpen} open={open}>
      <VoiceSelectorTrigger asChild>
        <Button className="w-full justify-start" id={id} variant="outline">
          {selected ? (
            <>
              <VoiceSelectorName>{selected.label}</VoiceSelectorName>
              <VoiceSelectorAccent value={selected.accent} />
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
          {VOICE_OPTIONS.map((voice) => (
            <VoicePickerItem
              key={voice.id}
              loadingVoice={loadingVoice}
              onPreview={handlePreview}
              onSelect={handleSelect}
              playingVoice={playingVoice}
              voice={voice}
            />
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
      <VoiceSelectorItem onSelect={handleSelect} value={voice.id}>
        <VoiceSelectorPreview
          loading={loadingVoice === voice.id}
          onPlay={handlePlay}
          playing={playingVoice === voice.id}
        />
        <VoiceSelectorName>{voice.label}</VoiceSelectorName>
        <VoiceSelectorDescription>{voice.description}</VoiceSelectorDescription>
        <VoiceSelectorBullet />
        <VoiceSelectorAccent value={voice.accent} />
        <VoiceSelectorBullet />
        <VoiceSelectorAge>{voice.age}</VoiceSelectorAge>
        <VoiceSelectorBullet />
        <VoiceSelectorGender value={voice.gender} />
      </VoiceSelectorItem>
    );
  }
);
VoicePickerItem.displayName = "VoicePickerItem";
