“Can you check that for me?”

There’s a pause. I’m about to ask whether the call is still connected when the agent starts to answer.

If I only had the language model’s request log, I could tell you how quickly it produced its first token. I’d still be guessing about most of the silence I just heard.

For a phone call, I start with a recording. I put one marker where the caller finishes speaking and another where the agent’s first audible word begins. Then I work inward from those two marks.

## Taking apart an 840 ms pause

Here’s an illustrative trace for a single turn. I’ve set the end of the caller’s last word to zero. All four events share a clock, and in this example the model waits for the turn detector before it starts.

![A pause of 840 milliseconds includes 390 ms to decide the turn is over, 210 ms to prepare the first phrase, and 240 ms to deliver audible speech.](/writing/voice-timeline.svg)

I use four timestamps because each gap suggests a different experiment.

```ts
const lastWord = 0
const turnEnd = 390
const phrase = 600
const playback = 840

console.table({
  turn: turnEnd - lastWord,
  reply: phrase - turnEnd,
  audio: playback - phrase,
  total: playback - lastWord,
})
```

**The first 390 ms** pass before the agent decides it can speak. Some of that time might go into waiting for a final transcript. Some might go into waiting to see if the caller continues. To separate those, I’d add a timestamp for the last transcript update.

**The next 210 ms** take us to the first chunk of text handed to the speech synthesizer. Suppose the model starts with “Your” and continues with “order is ready for pickup.” The first token arrived early, but I’d like to know how long the system held it while waiting for enough words to speak naturally.

**The final 240 ms** include everything from that handoff to audible speech. The synthesizer has to produce audio, the network has to carry it, and the receiver has to play it. The first audio packet could even contain silence.

Now I can put a limit on one proposed fix. If I make that entire middle stage twice as fast and everything else stays the same, I save 105 ms. The caller still waits 735 ms. That’s a useful calculation to do before spending a week comparing models.

## The work can overlap

![A caller’s microphone feeds streaming transcription and turn detection. The language model sends text to speech synthesis for playback. A new interruption can stop the reply.](/writing/voice-flow.svg)

A streaming recognizer can start making sense of a question while the caller is still talking. A language model can also begin drafting an answer before the turn detector gives the go-ahead. LiveKit describes this approach as [preemptive generation](https://docs.livekit.io/agents/multimodality/audio/#preemptive-speech-generation).

Say the model starts drafting at 250 ms and has a phrase ready at 460 ms. It still did 210 ms of work. The turn detector gave permission at 390 ms, so just 70 ms of that work extended the pause. Adding the full model duration to the turn delay would count 140 ms twice.

I’d keep the draft private until I know the caller has finished. Imagine the caller says “Move it to Friday,” pauses, then adds “actually, Monday.” I can discard the Friday draft. If I’ve already moved the appointment, I have a much harder problem.

## Where to put the last marker

On a test call I’d record the outgoing microphone and incoming reply as separate tracks on the caller’s device. That gives me a common time reference for the gap. A server trace can help explain the middle, but subtracting a server timestamp from a laptop timestamp without aligning their clocks can make the network look slower or faster than it was.

[LiveKit’s simulation guide](https://docs.livekit.io/testing/simulations/) distinguishes the delay observed by the caller from the delay reported by the agent. When the agent produces audio quickly but the caller hears it late, I look at the receiver.

For example, WebRTC buffers incoming audio to smooth out uneven packet arrivals. The [WebRTC statistics specification](https://www.w3.org/TR/webrtc-stats/#dom-rtcinboundrtpstreamstats-jitterbufferdelay) defines two counters that help here. For the same incoming stream, take the increase in `jitterBufferDelay` over the reply and divide it by the increase in `jitterBufferEmittedCount`, provided any samples came out. That gives the average time those samples spent in the buffer, in seconds. A high average would give me a reason to inspect the first few packets of the reply.

## The recording I’d play next

I’d take the same voice and record two requests.

1. “Can you move the appointment to Friday?”
2. “Can you move the appointment to Friday … actually, Monday?”

The silence after “Friday” is a chance to answer in the first recording and a chance to make a mistake in the second. [LiveKit’s turn detection study](https://livekit.com/blog/solving-end-of-turn-detection) evaluates that tradeoff by measuring latency alongside false cutoffs.

For each change I’d compare the median wait and the 95th percentile for clean turns, then count how often the agent spoke over a correction. I’d also interrupt a reply on purpose and listen for how many words kept playing after I spoke.

For the last test, I hide the trace and play the second recording. If I hear the agent confidently confirm Friday, I already know what to fix.
