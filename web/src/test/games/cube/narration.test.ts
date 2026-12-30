import { describe } from "vitest";
import type { VoiceManifest } from "../../../core/narration";
import manifest from "../../../cube/voiceManifest.json";
import { checkVoices } from "../shared/voiceChecks";

describe("the teacher's voice", () => checkVoices("cube", manifest as VoiceManifest));
