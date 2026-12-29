import { describe } from "vitest";
import type { VoiceManifest } from "../../../core/narration";
import manifest from "../../../xiangqi/voiceManifest.json";
import { checkVoices } from "../shared/voiceChecks";

describe("the teacher's voice", () => checkVoices("xiangqi", manifest as VoiceManifest));
