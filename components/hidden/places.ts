// The places on /hidden. Say no more about where a spot is than Mrudula did.
export type Place = {
  /** clip and first picture in public/images/hidden */
  file: string
  /** what is seen, for people who cannot see it */
  alt: string
  /** the words lying in the mist */
  lines: string[]
  /** where to look on narrow screens (object-position), when she is not in the middle */
  focus?: string
  /** shown once the mist is gone */
  note?: string
  reel?: { href: string; label: string }
  /** 9 x 16 RGB colours of the first picture, base64 */
  hint: string
}

export const PROFILE = 'https://www.instagram.com/mruduladidde/'

/** The road distance from Rajahmundry to Maredumilli (eastgodavari.ap.gov.in) */
export const KM = 87

/** The opening: a trip through Kerala, wiped free one by one */
export const PLACES: Place[] = [
  {
    file: 'place-1',
    alt: 'Mrudula turning in the last light on an empty beach',
    lines: ['Nobody', 'talks about', 'this place'],
    hint: '8OzC7+rA8OzC8e/E8fDF8fDD8e+/8u268uu18eSv8OOt8OOs8eKq8eCm8N6i8Nqe79Wa7tKW5MaU5MaT5MSR48KP48CL4b2I4LmG3rWE3LKCyKmIyamIyKiHx6eGxKSEwaGBvp5/vJt9upl7uJ6GtZuDrZR9qpF8rZV/rJV/qZJ7po53pYx1u6CFp4x0im9einBfo4t2sJmArZV7qZF2qZF0xKWEm3pibE5CcVVKnIJtt51/uZ9/t5x7uJx6xqWDn3xjdllOdV1WlnxptJd5v6OAwKN/wKJ8w6F+rItvhnJmemxnmoJut5h1wqN9xKaAwqR+u5t+rZN8gHVxbmlqnYl1wKB8xaR/x6aBxqWBrZaGoI2BdmtsaF9ik4B2tJuEuZ+FuZ6Eup2FopCJl4R9fWZjdV1ajHZwoY2DpZGGo4+EpZCEnod8lnxxiGlfh2ZbkHNomoN3nId6moV5nIZ5moBxk3hpjG1fjW1fknNlmX9umoFwmH9ul35uln5ukXhpjHFkjHFjjnRnknprkntrkXpqkXprknxskXprjndpjHVojHZpjXdqjXdqjnlrkHtt',
  },
  {
    file: 'place-2',
    alt: 'Mrudula on a boat, palm trees along the water behind her',
    lines: ['Get in', 'the boat'],
    hint: 'wcCzv76yu7uwt7mstLWnsrCitbOluLiqubqtv8C1vb60u72yubuvtreptLKkt7Wmurqtu7ywvcC3vL+2u760uryxuLisuLaourepvbyvv7+0u76zur2yu72xu7uuuLeouLSkurWmvbmrv7yvtbequLmtu7uvuLSnrqeWrqaVuLKhvriov7mpqK+nsLautrivraaan4t6pZOBuLGkwb6zwr+0qLOtsLiyr7OunZWLkXVjmX5sqaKYtLeytru2w8m5x8zBuby2lIyEgmhWg2pXkImAqq+qtr67zMylzs+0t7eoh3x0dlxNdVxMg3dvsrGqzdLMwcOGwMSRp6SFfGpdc1ZKdVlLg29msqmcy8+/usF6ucCCpaF3hGpaellQe2BUinFmraGPvcOqvcKJvMKVr6iJj3Zoe19YemVci3huraSVwcS0xMWqxsa1urKnin55XldWW1ZUeHFpq6WXxsa8ssLCt8XIrrm+e4aMRk9XQERIa2VbpJ+IuLyyjLjFjrnIhrHCZIeYQ1RgRkZKbGJYl5eFnbOzkLTBhbHCdKe8WoWbSVtoT0xSZV5dhY+Oh7C8',
  },
  {
    file: 'place-3',
    alt: 'Mrudula coming down a stony path through tall green leaves',
    lines: ['Now watch', 'your step'],
    hint: 'r8SmrMOkrcOkscSmuMeywc/FytXV0dnh1dzmjbBvjK9vjK1zkK11mbN8pbyMs8Whv824ytPMcJ9Nc59OdJhXeZJefptchKZaj69jn7h4r8KSZ5ZDapRFbodTdn1hd4pdb5dMcZxHfaNQjKxgYpA6YolAZXdSbW1ibnteXYZJVodCX41IbJdMXowvXII4VGtITVxVVGhST3RFRXFBR3RFT35FXYkrXIIvTGk7OlNGSmFKV3JLVXBOUW5PUnNPa44taoouW3Q3TmFHZ3VagYtqio50iIx3ho95do8ufpM7f4xQfIFnk5OAq6aSr6iarKabq6ide4s3l55eqqmGqqWVsKidtqyhsKefqKKcpqOdhYtIqqZ+vrWkuK+ls6ifrqSbpqCVpaCXqaWcmphhta2Pu7GjrKKZp5ySqqCVqKGTqaOVrqibua+Lw7iivbKjqp6RqJyOtKqeubCktq6hta6gyb6qyr6uvrKhr6GOsKSTv7aqw7uwvbapu7Woyr6wybytwrOhu66bvrOjxbyxv7mssa2brqqcyLqsxrenxremxrqsyL+zx8G2urano6GMmpaH',
  },
  {
    file: 'place-4',
    alt: 'A grey sea, then Mrudula walks into the picture',
    lines: ['Wait', 'for it'],
    hint: '1M7J1s/I18/I2M/J2c/J2M7I187I1M3G1MzG0svG1MzG1M3H1c3H1s3H1czGz8jDyMS/xcK+zsfBz8jC0MnD0MnDz8jCzMbBxcK9vr26u7u4ysO8y8S9y8W9ycS9xcG8wL+6vby4u7u3vLu3xb+3xb+4xL+4wb64vby3ubq2urq2vLq2v7u2v7uzv7y0v7u0vLu1u7q1urq1vLq1vru2wLu2ubexurixu7myu7mzurmzu7qzvbq0vrq0vrq0srKttLOttbSutrWvt7avt7awuLawuLawuLawp6ikqKmkp6ijpKWgoaOeoKKdoKKcoqSepaehnaCbnJ+blZqWipGMgYqFf4iDgImEh4+KjpWRmZyYlpqVjpSPhYyIgYqFg4uHho6Ki5OPkJaTlZeQkZSNi4+Hh4yEiY2GjZGLkZWOk5aQlJeRkZCFj46EiouAh4h9iYqAjIyCjo6Djo6Ejo6EiYZ6h4R3g4F0gYBzhIJ2h4R4h4R4h4N4h4N4e3ZqeXRneXNmenRnfXdqgHptgntvgXpugHpuZF9SZmBTaWNWbWVZcWpceXFkfXNne3JmenFl',
  },
]

/** The drive: the mist closes and opens as the visitor scrolls */
export const DRIVE: Place[] = [
  {
    file: 'road',
    alt: 'Mrudula walking up an empty road, green hills behind her',
    lines: ['Leave the', 'city behind'],
    hint: 'ob/ho8HjpcLkp8PlqMTmqsTmq8XnrMXorcbopsLjqMPlqsTmrMXnrcborsbosMfpscfpscjprMTjrsXlsMbnssfos8jptMnptcvqtsvqt8zpsMXhssbjtcfmtsjnuMrnucvous3pus3ou83ns8bdtcbfuMfhucjju8rjvMvkvMzkvMzivMvhrcDTscHVssHVr77Srr7Srr/TssLVtsXYucbYi6i8k6y/kKe4g5yrgZinhZmnjKOymrHCpLjJXIaSZYqXYYSQVHZ+XHF2aHB0ZHqBbI2bepurQ21eTHVlUHZlUXBdZWxcdGZfXmVkVHF2YICIRWg4UHI+WnlBZHlIfXVXkWxifW1qanZ5cIKGUGgvV241YHI/bXVRhnVjm25rk3R4hIKJgomRU18/W2VMZWxecXJufnJ0iGtzhW95fnqFfH+KXmJhZGdramx0bm94b253cGt1cGx3b3B7cHN+aWp0aWp1aGp0Z2p0Z2p1aGp1aGp1aGt2aW13Z2hyZWdxZWdxZmhzZml0ZWhzZGdyZGdzZWl1YGNtYWRuY2VvZWdyZGdyYmZxYWVwYWVyY2d0',
  },
  {
    file: 'forest',
    alt: 'Mrudula walking a stony path into the forest',
    lines: ['This is', 'Maredumilli'],
    note: 'From here, you walk.',
    hint: 'jq1YhKRSfZpGfJo3gqA5iqY/hJxFdo5JcIpFfp9Tfp1QepZIdpE7dpE6epQ9fJRDe5JMepBMZ45Mc5NReJNNepFCeY9BdYtDdoxHfJJQgJVTX4dOaYlScotQe5FKfZJJd4pHdIdKeI5WfJRaZIhUYYBTZn5PcYhOdo1NcoVHbH9HaYNSZoVYYoZRYXxRXnVMZHxMbYJMaXpFXnFAVHBHTG5MXoFHZXxNYHJJW29DYXJCXm1AU2VASWJGRmFHWnZBYXJIXWhGVGFAVmI9V2Q/VGVGU2hPVWtQUmVGWmRMXmJOWlxOVVVGWF5EXG9KXXtUX4FYWGVVYWxcbW9gal9ZWkdEYltEa3xQZ4lYZI9cYmxea3dnd3hocVpSXjo1blpEf4lddJJjaI9idW9ngHpxjHtzglpXbTw4e2ROiJFpdJBlXoBbinh0mIN/pYeFlmtqgFRPhnNegIpoaYRhWXZXjnp2nIWAqIyHmnl0jGxji3trdIFpYIBmXYBkjXdzl396noV/lXp0kHRujnxydntrY3hjYX5ji3JxlHx3n4WAoIR+oIJ9moJ6gnZpaWxVYHBQ',
  },
  {
    file: 'water',
    alt: 'Mrudula climbing the wall beside a rushing stream, up to a waterfall',
    lines: ['Follow', 'the water'],
    note: 'Wet stone is slippery. Go slowly.',
    hint: 'lapqd49MWnI+QFk2J0IoJkAlQlw1WnQ+W3cwdYxHX3c8UGc7PlU0KD8lIzsgM00nR2EuSWYpWXM0T2g1TGM4PFAwKj4jKEAgMUokQlwpTGgpVGw4U2o7VGs+SV01QVYsSGAuU20xZoAzdI8yYndLYnJKZXJKZHJCbH8/d45CfZc/iKE7kaw4hZF1f31ee25Md29DgIBGho5HgJJAg5s6j6g8sq2enIhqgWM8a1UwbmA4eHQ/d4E+f5I+jaRDv6uWl35hZlAuTkEkWFEwcW88gYZBiphDkaVFsZl3gW9UTUUzTEw4aGlOf39QiYdGhotAipZAnIxhgXNVYFhIcnBelJWCnpx8k41XhIE/hIg7i4JRhXhVd2lViYBoqaiTtrehpqJ3johIioQ8hn1KhXVRfWpTgnZXnJx3uLuhs7GUmJBcj4FBmIdepIxroohsl4VfmZdjsbWRt7inn5l/i4BUt56AxamMxqmMtZ54o59qr7SQv8K6s7KsmpeFzLCU0LSYzrKVv6eEqaF0rLCSv8S+w8XGtri10rWZ0raaz7OWwaiIqZ54paqOub+4xMjHwsXE',
  },
  {
    file: 'meadow',
    alt: 'Mrudula in tall grass beside a wide river, rain clouds above',
    lines: ['Stay for', 'the clouds'],
    note: 'Grass, river, weather. Nothing else.',
    hint: 'v8THwsbJw8XJtrzBp7C1o6+zp7G1q7O4rbS5wcbJxcfLxcbJvL/CrrW6pbC0pK+zqbG2sLa6x8nNzMzP0M7Py8nKwcHDsre6qrK2rrS4t7q8ysnK09DO29TS2tLQ0czLxsTEwMDAw8LCycbFsbSxxsO+2NDL3dLO2tDM2M/L2dDN29LO2tLOfouHmqCbwLy21szG3dDK3dLM3NLN2dHL1s7IXHBtdoOAoqWgw764zcS9ysK5w76zuLepra6dbH1wfIl6l5+LqqyVpqSNm5iBl5d4iI1nbnlTiZVmi5dhjppbiZRQcndCY2E6b2w3amwuUVkhgossfYcldYIdaXUXTVQUPz4YWlUaamQYYV0Uc3QJb3AIaWwHYGMISEoLODoOVVMPaWYNZ2UKbGoEaWYFZWMGYGAGT1MIQkcJUloHXWYEW2QDZmgDYGIDWF0EVF0EUVoGTVUITlwFTF8CSVwBW2QEVF8DSloDR1sDS1wHS1sKQ1oGO1cDN1QCTV8FSl4FR10FRFwFRFwHRFwJQVsHPVkGOlYFS1wHS18IS18IR1sHQ1kGRlsGTV8IUWAKT14K',
  },
  {
    file: 'river',
    focus: '100% 50%',
    alt: 'Mrudula standing in a river, looking at her hands',
    lines: ['Moments before', 'disaster'],
    note: 'My gold bracelet is about to fly into this river, and I have no idea. 4 million people have seen what happened next.',
    reel: { href: 'https://www.instagram.com/mruduladidde/reel/DgInncDyyDe/', label: 'See what happened' },
    hint: 'hK3ag7DigbHlf7DkfK/ie67heq7heq3gea3fhKCyiazQi7TlibTphrPnhLLmg7HlgrHkgrDjf41/i6KtlbTblrnrk7nskbfqj7bpjrbnjrXmcHlYhJKDma/An7vknrzrm7rqmrrpmLnnl7jlVGFAb31ekaCYn7PFoLbToLjbn7rgnbrim7jgN045T2RJc4Zsg5eJhpqZkaawm7HGmrTSlrLTOU8/Q1tDVG5PV3JYV3Fka4R+g5mchp6wfZu0VlpHVmFMV2tVTWVYRl9cWXJzboOHbICMX3aJXFdDX2JTZnNuYHN4Vmt3aH6NeIubb3yMX2l5TUo5WFtRand6a4GOYnyPd5CmjKG4hZatdYGXR0U5VVpXbHyGcYqdaoiffZmzkanFj6bCg5i0S0tIWWFobICUcImjbIOceJCshJ69gpu6epGtUVZgWWl9Yn2bYXqYW2qDYnGKanyaaH2cZXmWUF93U2uLVnWaUmyOSFdwSVFnUVZuWGN+XXCOSmOGTmqPU3KZUmyQRlh1QE5mQUxjSFRsT2F9Q2GJS2iPVXGYVW6UTGCARl1+QF2BOVZ4N1Nz',
  },
]
