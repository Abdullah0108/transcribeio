import { VoiceTranscriber } from "@/components/voice-transcriber";
export const instant = false;
export default async function StudioPage({searchParams}:{searchParams:Promise<{transcript?:string|string[]}>}){const {transcript}=await searchParams;return <VoiceTranscriber initialTranscriptId={typeof transcript==="string"?transcript:undefined}/>}
