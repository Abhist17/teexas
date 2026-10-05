//! Seven-card Texas Hold'em hand evaluator.
//!
//! Cards are encoded as `u8` in `0..52`: `rank = c % 13` (0 = deuce .. 12 = ace),
//! `suit = c / 13`. The evaluator returns a `u32` score where a higher score is
//! a stronger hand, so comparing two hands is a plain integer comparison:
//!
//! `score = category << 20 | r1 << 16 | r2 << 12 | r3 << 8 | r4 << 4 | r5`
//!
//! where `r1..r5` are the tie-break ranks in significance order.

pub const HIGH_CARD: u32 = 0;
pub const ONE_PAIR: u32 = 1;
pub const TWO_PAIR: u32 = 2;
pub const TRIPS: u32 = 3;
pub const STRAIGHT: u32 = 4;
pub const FLUSH: u32 = 5;
pub const FULL_HOUSE: u32 = 6;
pub const QUADS: u32 = 7;
pub const STRAIGHT_FLUSH: u32 = 8;

#[inline]
pub fn rank(card: u8) -> u8 {
    card % 13
}

#[inline]
pub fn suit(card: u8) -> u8 {
    card / 13
}

pub fn category(score: u32) -> u32 {
    score >> 20
}

fn pack(category: u32, ranks: &[u8]) -> u32 {
    let mut score = category << 20;
    for (i, r) in ranks.iter().take(5).enumerate() {
        score |= (*r as u32) << (16 - 4 * i as u32);
    }
    score
}

/// Highest rank of a 5-card straight inside `mask` (bit `r` set = rank `r`
/// present), counting the wheel A-2-3-4-5 as five-high.
fn straight_high(mask: u16) -> Option<u8> {
    // Shift left by one and put the ace in bit 0 so the wheel is contiguous.
    let ext: u32 = ((mask as u32) << 1) | (((mask >> 12) & 1) as u32);
    let mut top: i32 = 13;
    while top >= 4 {
        let window = 0b11111u32 << (top - 4);
        if ext & window == window {
            return Some((top - 1) as u8);
        }
        top -= 1;
    }
    None
}

/// Ranks present in `mask`, highest first.
fn ranks_desc(mask: u16) -> impl Iterator<Item = u8> {
    (0..13u8).rev().filter(move |r| mask & (1 << r) != 0)
}

/// Kicker at `i`, or 0 if there are fewer cards (never panics on-chain).
fn at(v: &[u8], i: usize) -> u8 {
    v.get(i).copied().unwrap_or(0)
}

/// Evaluate the best 5-card hand out of 5 to 7 cards.
pub fn evaluate(cards: &[u8]) -> u32 {
    let mut counts = [0u8; 13];
    let mut suit_masks = [0u16; 4];
    let mut rank_mask: u16 = 0;
    for &c in cards {
        let r = rank(c);
        counts[r as usize] += 1;
        suit_masks[suit(c) as usize] |= 1 << r;
        rank_mask |= 1 << r;
    }

    // Flushes and straight flushes.
    let flush_mask = suit_masks.iter().copied().find(|m| m.count_ones() >= 5);
    if let Some(fm) = flush_mask {
        if let Some(high) = straight_high(fm) {
            return pack(STRAIGHT_FLUSH, &[high]);
        }
    }

    // Group ranks by multiplicity, highest rank first.
    let mut quads: Option<u8> = None;
    let mut trips: [u8; 2] = [0; 2];
    let mut trips_n = 0;
    let mut pairs: [u8; 3] = [0; 3];
    let mut pairs_n = 0;
    for r in (0..13u8).rev() {
        match counts[r as usize] {
            4 => quads = Some(r),
            3 => {
                trips[trips_n] = r;
                trips_n += 1;
            }
            2 => {
                if pairs_n < 3 {
                    pairs[pairs_n] = r;
                    pairs_n += 1;
                }
            }
            _ => {}
        }
    }

    if let Some(q) = quads {
        let kicker = ranks_desc(rank_mask & !(1 << q)).next().unwrap_or(0);
        return pack(QUADS, &[q, kicker]);
    }

    if trips_n >= 1 {
        // A second set of trips also fills the house.
        let pair = if trips_n >= 2 {
            Some(trips[1].max(if pairs_n > 0 { pairs[0] } else { 0 }))
        } else if pairs_n > 0 {
            Some(pairs[0])
        } else {
            None
        };
        if let Some(p) = pair {
            return pack(FULL_HOUSE, &[trips[0], p]);
        }
    }

    if let Some(fm) = flush_mask {
        let top: Vec<u8> = ranks_desc(fm).take(5).collect();
        return pack(FLUSH, &top);
    }

    if let Some(high) = straight_high(rank_mask) {
        return pack(STRAIGHT, &[high]);
    }

    if trips_n == 1 {
        let k: Vec<u8> = ranks_desc(rank_mask & !(1 << trips[0])).take(2).collect();
        return pack(TRIPS, &[trips[0], at(&k, 0), at(&k, 1)]);
    }

    if pairs_n >= 2 {
        let (hi, lo) = (pairs[0], pairs[1]);
        let kicker = ranks_desc(rank_mask & !(1 << hi) & !(1 << lo))
            .next()
            .unwrap_or(0);
        return pack(TWO_PAIR, &[hi, lo, kicker]);
    }

    if pairs_n == 1 {
        let p = pairs[0];
        let k: Vec<u8> = ranks_desc(rank_mask & !(1 << p)).take(3).collect();
        return pack(ONE_PAIR, &[p, at(&k, 0), at(&k, 1), at(&k, 2)]);
    }

    let top: Vec<u8> = ranks_desc(rank_mask).take(5).collect();
    pack(HIGH_CARD, &top)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Parse "As Kd 2c" style card lists. Suits: c d h s.
    fn cards(s: &str) -> Vec<u8> {
        s.split_whitespace()
            .map(|t| {
                let b = t.as_bytes();
                let r = match b[0] {
                    b'2'..=b'9' => b[0] - b'2',
                    b'T' => 8,
                    b'J' => 9,
                    b'Q' => 10,
                    b'K' => 11,
                    b'A' => 12,
                    _ => panic!("bad rank"),
                };
                let su = match b[1] {
                    b'c' => 0,
                    b'd' => 1,
                    b'h' => 2,
                    b's' => 3,
                    _ => panic!("bad suit"),
                };
                su * 13 + r
            })
            .collect()
    }

    fn cat(s: &str) -> u32 {
        category(evaluate(&cards(s)))
    }

    #[test]
    fn categories() {
        assert_eq!(cat("As Ks Qs Js Ts 2d 3c"), STRAIGHT_FLUSH);
        assert_eq!(cat("Ah 2h 3h 4h 5h Kd Kc"), STRAIGHT_FLUSH);
        assert_eq!(cat("9c 9d 9h 9s 2d 3c 4h"), QUADS);
        assert_eq!(cat("9c 9d 9h 2s 2d 3c 4h"), FULL_HOUSE);
        assert_eq!(cat("9c 9d 9h 2s 2d 2c 4h"), FULL_HOUSE);
        assert_eq!(cat("Ac 9c 7c 4c 2c Kd Kh"), FLUSH);
        assert_eq!(cat("Ac 2d 3h 4s 5c 9d Kh"), STRAIGHT);
        assert_eq!(cat("Tc Jd Qh Ks Ac 2d 2h"), STRAIGHT);
        assert_eq!(cat("7c 7d 7h Ks 2c 4d 9h"), TRIPS);
        assert_eq!(cat("7c 7d Kh Ks 2c 4d 9h"), TWO_PAIR);
        assert_eq!(cat("7c 7d Kh Qs 2c 4d 9h"), ONE_PAIR);
        assert_eq!(cat("7c 3d Kh Qs 2c 4d 9h"), HIGH_CARD);
    }

    #[test]
    fn ordering() {
        let e = |s: &str| evaluate(&cards(s));
        // Wheel loses to six-high straight.
        assert!(e("Ac 2d 3h 4s 5c Jd Qh") < e("2c 3d 4h 5s 6c Jd Qh"));
        // Kicker decides.
        assert!(e("Ac Ad Kh 7s 5c 3d 2h") > e("Ac Ad Qh 7s 5c 3d 2h"));
        // Two pair: third pair is used as kicker.
        assert_eq!(
            e("Ac Ad Kh Ks Qc Qd 2h"),
            e("Ac Ad Kh Ks Qc 3d 2h")
        );
        // Board plays: identical scores.
        assert_eq!(
            e("2c 3d As Ks Qs Js Ts"),
            e("4c 5d As Ks Qs Js Ts")
        );
        // Higher full house wins.
        assert!(e("Kc Kd Kh 2s 2c 5d 7h") > e("Qc Qd Qh As Ac 5d 7h"));
        // Flush beats straight.
        assert!(e("2c 7c 9c Jc Kc 3d 4h") > e("Tc Jd Qh Ks Ac 2d 2h"));
    }
}
