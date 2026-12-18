I’m halfway through a message on my Mac. I want to say “Let’s ship on Friday,” but just as I get to “Friday” I remember there’s a demo that morning. I pause, check the calendar, and add “after the demo.”

In [LocalFlow](https://localflow.in), I can hold a key through that entire thought. As long as my finger stays down, I can take a breath or change my mind about how the sentence ends. When I let go, the app turns the recording into text.

![A single key hold spans “Let’s ship on Friday,” a pause, and “after the demo.” The key comes up after the last word.](/writing/dictation-hold.svg)

That was the appeal of push-to-talk for me. The person who knows whether the sentence is finished already has a finger on the keyboard.

Then I gave the same key a second job.

## The first tap of a double tap

Holding a key for a paragraph gets tiring. A double tap puts LocalFlow into hands-free mode so I can move my hand away. The tricky moment is the first release. At that instant a quick recording and the first half of a double tap look identical.

I could wait for a second tap before switching on the microphone. Try that while saying “ship it” as soon as you press the key. By the time the app decides what you meant, the first word may be gone.

Instead, LocalFlow starts recording on the first press when the speech engine is ready. It postpones one decision. **Should this release stop the recording?**

- If I’ve held the key for at least 350 milliseconds, releasing it ends capture immediately.
- For a shorter tap, the app schedules a stop 350 milliseconds later.
- If it recognizes a double tap in time, it cancels that stop and keeps the same recording running hands-free.

Those two uses of 350 milliseconds matter. The first measures how long I held the key. The second starts when I let go. After a long hold, transcription can start as soon as I release the key.

There’s an exception when the speech engine still needs to load. My finger might already be off the key by the time it’s ready. Starting the microphone then would leave it waiting for a release that already happened. The app asks me to press again.

## What happens after I let go

![The shortcut starts audio capture. Speech recognition, vocabulary and formatting produce text for the target app, with a copy option if insertion fails.](/writing/dictation-flow.svg)

For ordinary dictation, LocalFlow remembers which app was in front when I pressed the shortcut. After transcription, it applies vocabulary corrections and chooses how to format the text for that destination. A browser complicates this. Two Chrome tabs might contain a Slack conversation and a draft in Gmail.

One of my formatting tests starts with the same text in two places. In an ordinary editor the result stays on one line.

```text
Hi team, the build is ready. Thanks.
```

In Gmail, the greeting and sign-off get their own lines.

```text
Hi team,

The build is ready.

Thanks.
```

That’s as much editorial freedom as I want to give the formatter here. It can separate a greeting I actually said. It shouldn’t invent a subject or sign my name.

The same distinction applies to technical words. [Apple’s session on speech recognition](https://developer.apple.com/videos/play/wwdc2023/10101/) shows how to teach a recognizer a particular spelling or pronunciation. A separate problem comes up after recognition. Even if the engine got `userID` right, a cleanup pass could still turn it into `userid`. I test the formatter directly with identifiers, file paths and flags like `--dry-run`. That makes a failure easy to locate.

## An old result arrives late

Here’s the test I’d keep if I had to pick just one. A fake speech engine accepts a recording but waits before returning the transcript. While it’s waiting, I press Escape and start another recording. Only then does the test let the first result through.

[Swift’s task cancellation model](https://docs.swift.org/latest/documentation/the-swift-programming-language/concurrency/) lets a task finish work after it’s been asked to stop. So when transcription returns, the coordinator checks whether the task was cancelled. If it was, the task returns immediately.

The surprisingly important part is skipping cleanup. The microphone now belongs to the second recording. Resetting it to tidy up the first would throw away the sentence I’m speaking. The test checks that the mic is still recording, its reset count hasn’t changed, and the old words never reached either the editor or my history.

## The last inch to the cursor

Sometimes the editor has no focused text field by the time the words arrive. LocalFlow saves the formatted text to history before trying to insert it and offers a copyable result when it can’t find a target.

I also keep a separate outcome for editors that accept a paste command but won’t let the app read back the field. Retrying automatically could put the sentence in twice.

To test a new build, I dictate a short message, pause halfway through, then cancel and start again. I want to see exactly one copy of the sentence I kept. And I want my next keystroke to go right after it.
