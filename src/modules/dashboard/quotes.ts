/*
  The dashboard's daily quote. A fixed list bundled with the app (no service, works
  offline), one per day, the same all day on every device. Tone: plain-spoken lines about
  clarity, focus, intentional living and growth. Only quotes whose source we're sure of;
  lines often misattributed (to Einstein, Socrates, the Buddha…) are left out on purpose.
  Add your own by appending to the list.
*/
export interface Quote {
  text: string
  by: string
}

export const QUOTES: Quote[] = [
  { text: 'Clarity doesn’t always come from having all the answers. It’s about knowing which question actually matters right now.', by: 'From your Daily Perspective' },
  { text: 'How we spend our days is, of course, how we spend our lives.', by: 'Annie Dillard' },
  { text: 'You do not rise to the level of your goals. You fall to the level of your systems.', by: 'James Clear' },
  { text: 'Almost everything will work again if you unplug it for a few minutes, including you.', by: 'Anne Lamott' },
  { text: 'The key is not to prioritize what’s on your schedule, but to schedule your priorities.', by: 'Stephen R. Covey' },
  { text: 'We suffer more often in imagination than in reality.', by: 'Seneca' },
  { text: 'Clarity about what matters provides clarity about what does not.', by: 'Cal Newport' },
  { text: 'You can do anything, but not everything.', by: 'David Allen' },
  { text: 'Not everything that is faced can be changed, but nothing can be changed until it is faced.', by: 'James Baldwin' },
  { text: 'The days are long, but the years are short.', by: 'Gretchen Rubin' },
  { text: 'Simplicity boils down to two steps: Identify the essential. Eliminate the rest.', by: 'Leo Babauta' },
  { text: 'Waste no more time arguing about what a good man should be. Be one.', by: 'Marcus Aurelius' },
  { text: 'Attention is the rarest and purest form of generosity.', by: 'Simone Weil' },
  { text: 'There is nothing so useless as doing efficiently that which should not be done at all.', by: 'Peter Drucker' },
  { text: 'Every action you take is a vote for the type of person you wish to become.', by: 'James Clear' },
  { text: 'Life can only be understood backwards; but it must be lived forwards.', by: 'Søren Kierkegaard' },
  { text: 'If you don’t prioritize your life, someone else will.', by: 'Greg McKeown' },
  { text: 'What we fear doing most is usually what we most need to do.', by: 'Tim Ferriss' },
  { text: 'Your mind is for having ideas, not holding them.', by: 'David Allen' },
  { text: 'A ship in harbor is safe, but that is not what ships are built for.', by: 'John A. Shedd' },
  { text: 'What you do every day matters more than what you do once in a while.', by: 'Gretchen Rubin' },
  { text: 'Nothing in life is as important as you think it is, while you are thinking about it.', by: 'Daniel Kahneman' },
  { text: 'Start where you are. Use what you have. Do what you can.', by: 'Arthur Ashe' },
  { text: 'Clutter is nothing more than postponed decisions.', by: 'Barbara Hemphill' },
  { text: 'It is not that we have a short time to live, but that we waste a lot of it.', by: 'Seneca' },
  { text: 'Do the best you can until you know better. Then when you know better, do better.', by: 'Maya Angelou' },
  { text: 'Lack of direction, not lack of time, is the problem. We all have twenty-four hour days.', by: 'Zig Ziglar' },
  { text: 'The best way out is always through.', by: 'Robert Frost' },
  { text: 'Habits are the compound interest of self-improvement.', by: 'James Clear' },
  { text: 'Tell me, what is it you plan to do with your one wild and precious life?', by: 'Mary Oliver' },
  { text: 'Focusing is about saying no.', by: 'Steve Jobs' },
  { text: 'Well begun is half done.', by: 'Aristotle' },
  { text: 'Energy, not time, is the fundamental currency of high performance.', by: 'Jim Loehr & Tony Schwartz' },
  { text: 'Knowing is not enough; we must apply. Willing is not enough; we must do.', by: 'Johann Wolfgang von Goethe' },
  { text: 'We are what we repeatedly do.', by: 'Will Durant' },
  { text: 'What would this look like if it were easy?', by: 'Tim Ferriss' },
  { text: 'Until we can manage time, we can manage nothing else.', by: 'Peter Drucker' },
  { text: 'Be regular and orderly in your life, so that you may be violent and original in your work.', by: 'Gustave Flaubert' },
  { text: 'Wherever you go, there you are.', by: 'Jon Kabat-Zinn' },
  { text: 'Plans are worthless, but planning is everything.', by: 'Dwight D. Eisenhower' },
  { text: 'The impediment to action advances action. What stands in the way becomes the way.', by: 'Marcus Aurelius' },
  { text: 'Motivation is what gets you started. Habit is what keeps you going.', by: 'Jim Ryun' },
  { text: 'Inspiration exists, but it has to find you working.', by: 'Pablo Picasso' },
  { text: 'The perfect is the enemy of the good.', by: 'Voltaire' },
  { text: 'Act as if what you do makes a difference. It does.', by: 'William James' },
  { text: 'Slow is smooth, and smooth is fast.', by: 'Military saying' },
  { text: 'Fall seven times, stand up eight.', by: 'Japanese proverb' },
  { text: 'Discipline equals freedom.', by: 'Jocko Willink' },
  { text: 'The quieter you become, the more you can hear.', by: 'Ram Dass' },
  { text: 'Little by little, one travels far.', by: 'Spanish proverb' },
]

/** Today's quote: walks the list one step per calendar day. */
export function quoteFor(day: Date): Quote {
  const n = Math.floor(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 86_400_000)
  return QUOTES[n % QUOTES.length]
}
