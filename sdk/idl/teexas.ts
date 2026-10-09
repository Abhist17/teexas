/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/teexas.json`.
 */
export type Teexas = {
  "address": "6J5ifUZP2CyDqoxMrdeFWBgMyfc4L1Q8E87wZvE8oyme",
  "metadata": {
    "name": "teexas",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Trustless Texas Hold'em on MagicBlock Private Ephemeral Rollups"
  },
  "instructions": [
    {
      "name": "act",
      "docs": [
        "Fold, check, call, bet/raise or shove. Signed by the player or their",
        "session key. `salt` is fresh client randomness stirred into the pool."
      ],
      "discriminator": [
        114,
        158,
        229,
        112,
        242,
        50,
        227,
        5
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "deck",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "action",
          "type": {
            "defined": {
              "name": "playerAction"
            }
          }
        },
        {
          "name": "salt",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "buyIn",
      "docs": [
        "Buy chips at a cash table, any time it is running: `chips` × the chip",
        "value goes into the vault, and the player gets a hand and a ticket,",
        "which the client delegates to the TEE and seats with `take_seat`."
      ],
      "discriminator": [
        126,
        94,
        133,
        165,
        163,
        236,
        161,
        152
      ],
      "accounts": [
        {
          "name": "player",
          "writable": true,
          "signer": true
        },
        {
          "name": "table",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "arg",
                "path": "tableId"
              }
            ]
          }
        },
        {
          "name": "hand",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  97,
                  110,
                  100
                ]
              },
              {
                "kind": "arg",
                "path": "tableId"
              },
              {
                "kind": "account",
                "path": "player"
              }
            ]
          }
        },
        {
          "name": "ticket",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  105,
                  99,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "tableId"
              },
              {
                "kind": "account",
                "path": "player"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "tableId"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "tableId",
          "type": "u64"
        },
        {
          "name": "chips",
          "type": "u64"
        },
        {
          "name": "sessionKey",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "cashOut",
      "docs": [
        "Pay a ticket's chips from the vault and close it (and the hand, if it",
        "is back) to the player. Anyone may trigger it once the player has left;",
        "before the ticket was ever delegated, the player may call it to cancel",
        "the buy-in for a full refund."
      ],
      "discriminator": [
        1,
        110,
        57,
        58,
        159,
        157,
        243,
        192
      ],
      "accounts": [
        {
          "name": "payer",
          "signer": true
        },
        {
          "name": "player",
          "writable": true
        },
        {
          "name": "ticket",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  105,
                  99,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "ticket.table_id",
                "account": "ticket"
              },
              {
                "kind": "account",
                "path": "ticket.player",
                "account": "ticket"
              }
            ]
          }
        },
        {
          "name": "hand",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  97,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "ticket.table_id",
                "account": "ticket"
              },
              {
                "kind": "account",
                "path": "ticket.player",
                "account": "ticket"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "ticket.table_id",
                "account": "ticket"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "closeTable",
      "docs": [
        "Return all rent after a game: the table and deck to the creator, each",
        "hand to its player. Permissionless; allowed once the table is settled",
        "(or an empty lobby). Every seated player's hand must already be back on",
        "Solana (see `release_hands`).",
        "",
        "Remaining accounts: `[hand, player]` for every seated player."
      ],
      "discriminator": [
        149,
        214,
        44,
        14,
        190,
        244,
        132,
        48
      ],
      "accounts": [
        {
          "name": "payer",
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "deck",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "creator",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "createTable",
      "discriminator": [
        214,
        142,
        131,
        250,
        242,
        83,
        135,
        185
      ],
      "accounts": [
        {
          "name": "creator",
          "writable": true,
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "arg",
                "path": "tableId"
              }
            ]
          }
        },
        {
          "name": "deck",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  99,
                  107
                ]
              },
              {
                "kind": "arg",
                "path": "tableId"
              }
            ]
          }
        },
        {
          "name": "stats",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  116,
                  97,
                  116,
                  115
                ]
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "tableId"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "tableId",
          "type": "u64"
        },
        {
          "name": "params",
          "type": {
            "defined": {
              "name": "tableParams"
            }
          }
        }
      ]
    },
    {
      "name": "deal",
      "docs": [
        "VRF callback: shuffle and deal hole cards into the private hands."
      ],
      "discriminator": [
        128,
        0,
        138,
        208,
        72,
        249,
        203,
        239
      ],
      "accounts": [
        {
          "name": "vrfProgramIdentity",
          "docs": [
            "Scoped VRF identity PDA, bound to this program. Its presence as a signer proves",
            "the callback was issued by the VRF program for this program."
          ],
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "deck",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "randomness",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "handNumber",
          "type": "u32"
        },
        {
          "name": "nonce",
          "type": "u8"
        }
      ]
    },
    {
      "name": "delegatePda",
      "docs": [
        "Delegate a table PDA to the ephemeral rollup. Only allowed once the",
        "game has started (so nobody can freeze a lobby), only by someone at the",
        "table (so a stranger can't front-run the hand delegations), and only to",
        "the TEE validator (so no account can be sent to a non-private rollup)."
      ],
      "discriminator": [
        248,
        217,
        193,
        46,
        124,
        191,
        64,
        135
      ],
      "accounts": [
        {
          "name": "bufferPda",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "pda"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                78,
                170,
                164,
                183,
                97,
                60,
                62,
                109,
                64,
                17,
                16,
                234,
                246,
                97,
                82,
                116,
                115,
                161,
                141,
                111,
                133,
                113,
                191,
                22,
                182,
                27,
                54,
                67,
                102,
                68,
                50,
                253
              ]
            }
          }
        },
        {
          "name": "delegationRecordPda",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "pda"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataPda",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "pda"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "pda",
          "writable": true
        },
        {
          "name": "table",
          "docs": [
            "May be the same account as `pda`."
          ]
        },
        {
          "name": "payer",
          "signer": true
        },
        {
          "name": "validator",
          "optional": true
        },
        {
          "name": "ownerProgram",
          "address": "6J5ifUZP2CyDqoxMrdeFWBgMyfc4L1Q8E87wZvE8oyme"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "accountType",
          "type": {
            "defined": {
              "name": "accountType"
            }
          }
        }
      ]
    },
    {
      "name": "emote",
      "docs": [
        "Send a table reaction. Free and instant on the rollup.",
        "",
        "`code` is an emoji, a quick-chat phrase, or an item thrown at another",
        "seat (see `EMOTE_COUNT`, `CHAT_BASE`, `THROW_BASE` in state.rs)."
      ],
      "discriminator": [
        201,
        94,
        68,
        239,
        133,
        217,
        183,
        66
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "code",
          "type": "u8"
        }
      ]
    },
    {
      "name": "finishGame",
      "docs": [
        "Game over: wipe every secret, then commit and return the table and the",
        "deck to Solana so the prize pool can be settled. Hands are wiped here",
        "and returned afterwards by `release_hands` (one intent can only carry a",
        "few accounts).",
        "",
        "Remaining accounts: the hand of every seated player."
      ],
      "discriminator": [
        168,
        120,
        86,
        113,
        64,
        116,
        2,
        146
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "deck",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "joinTable",
      "discriminator": [
        14,
        117,
        84,
        51,
        95,
        146,
        171,
        70
      ],
      "accounts": [
        {
          "name": "player",
          "writable": true,
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "deck",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "hand",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  97,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              },
              {
                "kind": "account",
                "path": "player"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "sessionKey",
          "type": "pubkey"
        },
        {
          "name": "salt",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "leaveTable",
      "docs": [
        "Leave before the game starts: refund the buy-in and close the hand."
      ],
      "discriminator": [
        163,
        153,
        94,
        194,
        19,
        106,
        113,
        32
      ],
      "accounts": [
        {
          "name": "player",
          "writable": true,
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "hand",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  97,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              },
              {
                "kind": "account",
                "path": "player"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "processUndelegation",
      "discriminator": [
        196,
        28,
        41,
        206,
        48,
        37,
        51,
        167
      ],
      "accounts": [
        {
          "name": "baseAccount",
          "writable": true
        },
        {
          "name": "buffer",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  117,
                  110,
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  101,
                  45,
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "baseAccount"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                181,
                183,
                0,
                225,
                242,
                87,
                58,
                192,
                204,
                6,
                34,
                1,
                52,
                74,
                207,
                151,
                184,
                53,
                6,
                235,
                140,
                229,
                25,
                152,
                204,
                98,
                126,
                24,
                147,
                128,
                167,
                62
              ]
            }
          }
        },
        {
          "name": "payer",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "accountSeeds",
          "type": {
            "vec": "bytes"
          }
        }
      ]
    },
    {
      "name": "rabbitHunt",
      "docs": [
        "Rabbit hunt: after a hand ends before the river, turn over the board",
        "cards that would have come, straight from the sealed deck (with the",
        "same burns). They carry `RABBIT_BIT` so nobody mistakes them for the",
        "real board. Free on the rollup; anyone at the table may call it."
      ],
      "discriminator": [
        12,
        128,
        14,
        134,
        103,
        194,
        124,
        169
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "deck",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "registerPlayer",
      "docs": [
        "Open a lifetime record for a wallet (idempotent). The app sends it with",
        "a human player's first `join_table`; settled games then update it."
      ],
      "discriminator": [
        242,
        146,
        194,
        234,
        234,
        145,
        228,
        42
      ],
      "accounts": [
        {
          "name": "player",
          "writable": true,
          "signer": true
        },
        {
          "name": "stats",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  108,
                  97,
                  121,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "player"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "releaseHands",
      "docs": [
        "Return wiped hands to Solana after a game (reclaims their rent).",
        "Permissionless; only hands that were dealt and then wiped by",
        "`finish_game` qualify. (Before the first deal a hand holds no cards",
        "either, so `hand_number > 0` is what stops an early release.)",
        "",
        "Remaining accounts: up to `MAX_HANDS_PER_RELEASE` hands."
      ],
      "discriminator": [
        126,
        92,
        72,
        95,
        20,
        180,
        69,
        35
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "retryShuffle",
      "docs": [
        "Re-request randomness if the VRF callback never arrived."
      ],
      "discriminator": [
        195,
        207,
        178,
        172,
        82,
        135,
        119,
        117
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "deck",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "deckPermission",
          "writable": true
        },
        {
          "name": "oracleQueue",
          "writable": true
        },
        {
          "name": "permissionProgram",
          "address": "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        },
        {
          "name": "ephemeralVault",
          "writable": true,
          "address": "MagicVau1t999999999999999999999999999999999"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "programIdentity",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  100,
                  101,
                  110,
                  116,
                  105,
                  116,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "vrfProgram",
          "address": "Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz"
        },
        {
          "name": "slotHashes",
          "address": "SysvarS1otHashes111111111111111111111111111"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "setName",
      "docs": [
        "Choose the name shown at tables and on the leaderboard."
      ],
      "discriminator": [
        78,
        194,
        111,
        229,
        198,
        169,
        162,
        106
      ],
      "accounts": [
        {
          "name": "player",
          "writable": true,
          "signer": true
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "player"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "name",
          "type": "string"
        }
      ]
    },
    {
      "name": "settle",
      "docs": [
        "Pay the prize pool by finishing place and record the result. Anyone can",
        "trigger it; funds only go to the recorded winners and the treasury.",
        "",
        "Remaining accounts: the wallets of the paid places, 1st first (paid",
        "tables only), then optionally the `PlayerStats` of seated players."
      ],
      "discriminator": [
        175,
        42,
        185,
        87,
        144,
        131,
        102,
        212
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "treasury",
          "writable": true,
          "address": "4u8ckM2U1GBpizKKDVdnb6wfGtenUECDZCbcLMiBHpFc"
        },
        {
          "name": "stats",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  116,
                  97,
                  116,
                  115
                ]
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "showHand",
      "docs": [
        "Show your hole cards to the table once a hand is over, for example",
        "after a bluff. Only the player (or their session key) can make their",
        "own hand public; the next deal makes it private again."
      ],
      "discriminator": [
        201,
        3,
        171,
        37,
        106,
        51,
        94,
        152
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "hand",
          "writable": true
        },
        {
          "name": "permission",
          "writable": true
        },
        {
          "name": "permissionProgram",
          "address": "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        },
        {
          "name": "ephemeralVault",
          "writable": true,
          "address": "MagicVau1t999999999999999999999999999999999"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "showdown",
      "docs": [
        "Award the pot(s) and reveal the hands that reached showdown.",
        "",
        "Remaining accounts: `[hand, hand_permission]` for every seat still in",
        "the hand, in seat order."
      ],
      "discriminator": [
        42,
        62,
        227,
        166,
        247,
        144,
        182,
        162
      ],
      "accounts": [
        {
          "name": "payer",
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "permissionProgram",
          "address": "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        },
        {
          "name": "ephemeralVault",
          "writable": true,
          "address": "MagicVau1t999999999999999999999999999999999"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "sitIn",
      "docs": [
        "Come back after being marked as sitting out."
      ],
      "discriminator": [
        218,
        106,
        130,
        189,
        169,
        100,
        65,
        72
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "standUp",
      "docs": [
        "Leave a cash table with your chips: between hands, or any time you are",
        "not in the hand. Anyone may stand up a player who is out of chips or",
        "away; their chips still only ever go to them. The ticket and the wiped",
        "hand return to Solana, where `cash_out` pays the chips from the vault.",
        "A ticket that never got a seat is refunded in full."
      ],
      "discriminator": [
        0,
        17,
        202,
        143,
        95,
        210,
        199,
        229
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "ticket",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  105,
                  99,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              },
              {
                "kind": "account",
                "path": "ticket.player",
                "account": "ticket"
              }
            ]
          }
        },
        {
          "name": "hand",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  97,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              },
              {
                "kind": "account",
                "path": "ticket.player",
                "account": "ticket"
              }
            ]
          }
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "startGame",
      "docs": [
        "Lock the seats. Allowed when the table is full, by the creator, or by any",
        "seated player once the creator has left. The client then delegates",
        "table, deck and hands to the TEE validator with `delegate_pda`."
      ],
      "discriminator": [
        249,
        47,
        252,
        172,
        184,
        162,
        245,
        14
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "startHand",
      "docs": [
        "Post blinds and request VRF randomness for the next hand. Also makes",
        "sure the deck and every hand are private before any card is dealt.",
        "",
        "Remaining accounts: `[hand, hand_permission]` for every seat still in",
        "the tournament, in seat order."
      ],
      "discriminator": [
        50,
        173,
        164,
        52,
        65,
        42,
        197,
        135
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "deck",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "deckPermission",
          "writable": true
        },
        {
          "name": "oracleQueue",
          "writable": true
        },
        {
          "name": "permissionProgram",
          "address": "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        },
        {
          "name": "ephemeralVault",
          "writable": true,
          "address": "MagicVau1t999999999999999999999999999999999"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "programIdentity",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  100,
                  101,
                  110,
                  116,
                  105,
                  116,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "vrfProgram",
          "address": "Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz"
        },
        {
          "name": "slotHashes",
          "address": "SysvarS1otHashes111111111111111111111111111"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "takeSeat",
      "docs": [
        "Sit down at a cash table with a delegated ticket, even mid-hand: the",
        "player is dealt in from the next hand. Takes `seat` if it is empty,",
        "otherwise the first empty seat."
      ],
      "discriminator": [
        7,
        166,
        54,
        232,
        71,
        160,
        121,
        122
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "ticket",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  105,
                  99,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              },
              {
                "kind": "account",
                "path": "ticket.player",
                "account": "ticket"
              }
            ]
          }
        },
        {
          "name": "hand",
          "docs": [
            "until the hand is delegated and can be dealt to."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  97,
                  110,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              },
              {
                "kind": "account",
                "path": "ticket.player",
                "account": "ticket"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "seat",
          "type": "u8"
        }
      ]
    },
    {
      "name": "timeout",
      "docs": [
        "Anyone may force the player on turn to check/fold once time is up."
      ],
      "discriminator": [
        9,
        54,
        46,
        169,
        156,
        189,
        80,
        247
      ],
      "accounts": [
        {
          "name": "signer",
          "signer": true
        },
        {
          "name": "table",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  97,
                  98,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        },
        {
          "name": "deck",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  99,
                  107
                ]
              },
              {
                "kind": "account",
                "path": "table.table_id",
                "account": "table"
              }
            ]
          }
        }
      ],
      "args": []
    }
  ],
  "accounts": [
    {
      "name": "deck",
      "discriminator": [
        192,
        215,
        78,
        133,
        216,
        161,
        59,
        154
      ]
    },
    {
      "name": "globalStats",
      "discriminator": [
        119,
        53,
        78,
        3,
        254,
        129,
        78,
        28
      ]
    },
    {
      "name": "playerHand",
      "discriminator": [
        16,
        240,
        39,
        61,
        10,
        73,
        250,
        160
      ]
    },
    {
      "name": "playerStats",
      "discriminator": [
        169,
        146,
        242,
        176,
        102,
        118,
        231,
        172
      ]
    },
    {
      "name": "profile",
      "discriminator": [
        184,
        101,
        165,
        188,
        95,
        63,
        127,
        188
      ]
    },
    {
      "name": "table",
      "discriminator": [
        34,
        100,
        138,
        97,
        236,
        129,
        230,
        112
      ]
    },
    {
      "name": "ticket",
      "discriminator": [
        41,
        228,
        24,
        165,
        78,
        90,
        235,
        200
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "badSeatCount",
      "msg": "Table needs between 2 and 6 seats."
    },
    {
      "code": 6001,
      "name": "badParams",
      "msg": "Invalid table parameters."
    },
    {
      "code": 6002,
      "name": "notInLobby",
      "msg": "Table is not in the lobby."
    },
    {
      "code": 6003,
      "name": "tableFull",
      "msg": "Table is full."
    },
    {
      "code": 6004,
      "name": "alreadySeated",
      "msg": "Already seated at this table."
    },
    {
      "code": 6005,
      "name": "notSeated",
      "msg": "Not seated at this table."
    },
    {
      "code": 6006,
      "name": "notEnoughPlayers",
      "msg": "Need at least two players."
    },
    {
      "code": 6007,
      "name": "notCreator",
      "msg": "Only the creator can start before the table is full."
    },
    {
      "code": 6008,
      "name": "notPlaying",
      "msg": "Game is not running."
    },
    {
      "code": 6009,
      "name": "handInProgress",
      "msg": "A hand is already in progress."
    },
    {
      "code": 6010,
      "name": "tooEarly",
      "msg": "Too early to start the next hand."
    },
    {
      "code": 6011,
      "name": "notYourTurn",
      "msg": "Not your turn."
    },
    {
      "code": 6012,
      "name": "notBetting",
      "msg": "No betting round in progress."
    },
    {
      "code": 6013,
      "name": "cannotAct",
      "msg": "This seat cannot act."
    },
    {
      "code": 6014,
      "name": "cannotCheck",
      "msg": "Cannot check facing a bet."
    },
    {
      "code": 6015,
      "name": "raiseTooSmall",
      "msg": "Raise is below the minimum."
    },
    {
      "code": 6016,
      "name": "insufficientChips",
      "msg": "Not enough chips."
    },
    {
      "code": 6017,
      "name": "notTimedOut",
      "msg": "The player still has time to act."
    },
    {
      "code": 6018,
      "name": "notShowdown",
      "msg": "Not at showdown."
    },
    {
      "code": 6019,
      "name": "missingHand",
      "msg": "Missing a hand account for a player in the hand."
    },
    {
      "code": 6020,
      "name": "wrongAccount",
      "msg": "Account does not match the expected PDA."
    },
    {
      "code": 6021,
      "name": "unauthorized",
      "msg": "Signer is neither the player nor their session key."
    },
    {
      "code": 6022,
      "name": "staleRandomness",
      "msg": "Randomness callback does not match the pending shuffle."
    },
    {
      "code": 6023,
      "name": "notShuffling",
      "msg": "Not waiting for randomness."
    },
    {
      "code": 6024,
      "name": "notFinished",
      "msg": "Game is not finished."
    },
    {
      "code": 6025,
      "name": "alreadyPaid",
      "msg": "Prizes already paid."
    },
    {
      "code": 6026,
      "name": "stillDelegated",
      "msg": "Table must be back on the base layer to settle."
    },
    {
      "code": 6027,
      "name": "mathOverflow",
      "msg": "Arithmetic overflow."
    },
    {
      "code": 6028,
      "name": "cannotShow",
      "msg": "Cards can only be shown once the hand is over."
    },
    {
      "code": 6029,
      "name": "badEmote",
      "msg": "Unknown reaction."
    },
    {
      "code": 6030,
      "name": "wrongValidator",
      "msg": "Tables can only be delegated to the TEE validator."
    },
    {
      "code": 6031,
      "name": "missingStats",
      "msg": "Every human player's record must be passed to settle."
    },
    {
      "code": 6032,
      "name": "noRabbit",
      "msg": "There is nothing left to hunt for this hand."
    },
    {
      "code": 6033,
      "name": "badName",
      "msg": "Names are 3 to 16 letters, digits, spaces, '-' or '_'."
    },
    {
      "code": 6034,
      "name": "notCash",
      "msg": "Only cash tables allow this."
    },
    {
      "code": 6035,
      "name": "badBuyIn",
      "msg": "Buy in for 10 to 1,000 big blinds."
    },
    {
      "code": 6036,
      "name": "ticketUsed",
      "msg": "This buy-in has already been used."
    }
  ],
  "types": [
    {
      "name": "accountType",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "table",
            "fields": [
              {
                "name": "tableId",
                "type": "u64"
              }
            ]
          },
          {
            "name": "deck",
            "fields": [
              {
                "name": "tableId",
                "type": "u64"
              }
            ]
          },
          {
            "name": "hand",
            "fields": [
              {
                "name": "tableId",
                "type": "u64"
              },
              {
                "name": "player",
                "type": "pubkey"
              }
            ]
          },
          {
            "name": "ticket",
            "fields": [
              {
                "name": "tableId",
                "type": "u64"
              },
              {
                "name": "player",
                "type": "pubkey"
              }
            ]
          }
        ]
      }
    },
    {
      "name": "actionKind",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "none"
          },
          {
            "name": "fold"
          },
          {
            "name": "check"
          },
          {
            "name": "call"
          },
          {
            "name": "bet"
          },
          {
            "name": "raise"
          },
          {
            "name": "allIn"
          },
          {
            "name": "smallBlind"
          },
          {
            "name": "bigBlind"
          },
          {
            "name": "timeout"
          }
        ]
      }
    },
    {
      "name": "deck",
      "docs": [
        "The shuffled deck. Its ephemeral permission is private with NO members, so",
        "not even the players or the table creator can read it — only the program,",
        "running inside the TEE, ever sees the card order."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "tableId",
            "type": "u64"
          },
          {
            "name": "handNumber",
            "type": "u32"
          },
          {
            "name": "cards",
            "type": {
              "array": [
                "u8",
                52
              ]
            }
          },
          {
            "name": "next",
            "docs": [
              "Index of the next card to deal."
            ],
            "type": "u8"
          },
          {
            "name": "entropy",
            "docs": [
              "Secret entropy pool, stirred by every player action. Mixed with the",
              "VRF output so that neither the oracle nor any player can predict a deal."
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "globalStats",
      "docs": [
        "Protocol-wide counters for the public stats page."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "tablesCreated",
            "type": "u64"
          },
          {
            "name": "gamesSettled",
            "type": "u64"
          },
          {
            "name": "rankedGames",
            "docs": [
              "Games settled with at least two humans at the table."
            ],
            "type": "u64"
          },
          {
            "name": "handsDealt",
            "type": "u64"
          },
          {
            "name": "seatsFilled",
            "docs": [
              "Human seats across settled games."
            ],
            "type": "u64"
          },
          {
            "name": "prizePaid",
            "type": "u64"
          },
          {
            "name": "feesPaid",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "lastAction",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "seat",
            "type": "u8"
          },
          {
            "name": "kind",
            "type": {
              "defined": {
                "name": "actionKind"
              }
            }
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "phase",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "idle"
          },
          {
            "name": "shuffling"
          },
          {
            "name": "preflop"
          },
          {
            "name": "flop"
          },
          {
            "name": "turn"
          },
          {
            "name": "river"
          },
          {
            "name": "showdown"
          },
          {
            "name": "handOver"
          }
        ]
      }
    },
    {
      "name": "playerAction",
      "docs": [
        "What a player wants to do on their turn."
      ],
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "fold"
          },
          {
            "name": "check"
          },
          {
            "name": "call"
          },
          {
            "name": "raise",
            "fields": [
              {
                "name": "to",
                "type": "u64"
              }
            ]
          },
          {
            "name": "allIn"
          }
        ]
      }
    },
    {
      "name": "playerHand",
      "docs": [
        "A player's hole cards. Private to the player and their session key until a",
        "showdown reveals them; folded hands are never revealed."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "tableId",
            "type": "u64"
          },
          {
            "name": "player",
            "type": "pubkey"
          },
          {
            "name": "handNumber",
            "type": "u32"
          },
          {
            "name": "cards",
            "type": {
              "array": [
                "u8",
                2
              ]
            }
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "playerStats",
      "docs": [
        "Lifetime record of one wallet, updated on Solana when a game settles.",
        "Created by `register_player`; robots and burner seats never have one."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "player",
            "type": "pubkey"
          },
          {
            "name": "games",
            "docs": [
              "Games against at least one other human."
            ],
            "type": "u32"
          },
          {
            "name": "wins",
            "docs": [
              "1st places in those games."
            ],
            "type": "u32"
          },
          {
            "name": "cashes",
            "docs": [
              "Finishes in the paid places (1st, or 1st–2nd at 4+ seats)."
            ],
            "type": "u32"
          },
          {
            "name": "practiceGames",
            "docs": [
              "Games against the house robots only."
            ],
            "type": "u32"
          },
          {
            "name": "practiceWins",
            "type": "u32"
          },
          {
            "name": "hands",
            "docs": [
              "Hands played across all games."
            ],
            "type": "u32"
          },
          {
            "name": "wonLamports",
            "docs": [
              "Lamports paid out to this wallet by settled prize pools."
            ],
            "type": "u64"
          },
          {
            "name": "buyInLamports",
            "docs": [
              "Lamports paid in as buy-ins."
            ],
            "type": "u64"
          },
          {
            "name": "bestPlace",
            "docs": [
              "Best finishing place (0 = none yet)."
            ],
            "type": "u8"
          },
          {
            "name": "lastPlayed",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "profile",
      "docs": [
        "A player's chosen table name (base layer, one per wallet)."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "player",
            "type": "pubkey"
          },
          {
            "name": "name",
            "type": {
              "array": [
                "u8",
                16
              ]
            }
          },
          {
            "name": "nameLen",
            "type": "u8"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "seat",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "player",
            "type": "pubkey"
          },
          {
            "name": "sessionKey",
            "docs": [
              "Burner key allowed to act for `player` at this table (no wallet popups)."
            ],
            "type": "pubkey"
          },
          {
            "name": "stack",
            "type": "u64"
          },
          {
            "name": "streetBet",
            "docs": [
              "Chips committed on the current street."
            ],
            "type": "u64"
          },
          {
            "name": "totalBet",
            "docs": [
              "Chips committed over the whole hand (drives side pots)."
            ],
            "type": "u64"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "seatStatus"
              }
            }
          },
          {
            "name": "acted",
            "docs": [
              "Has acted since the last full bet/raise on this street."
            ],
            "type": "bool"
          },
          {
            "name": "sittingOut",
            "type": "bool"
          },
          {
            "name": "timeouts",
            "type": "u8"
          },
          {
            "name": "place",
            "docs": [
              "Finishing position once busted (1 = winner). 0 = still alive."
            ],
            "type": "u8"
          },
          {
            "name": "revealed",
            "docs": [
              "Hole cards were revealed at the last showdown."
            ],
            "type": "bool"
          },
          {
            "name": "permissionReady",
            "docs": [
              "The hand account's ephemeral permission exists on the ER."
            ],
            "type": "bool"
          },
          {
            "name": "lastWon",
            "docs": [
              "Chips won in the last completed hand (for the UI)."
            ],
            "type": "u64"
          },
          {
            "name": "lastScore",
            "docs": [
              "Hand score at the last showdown (0 when not shown)."
            ],
            "type": "u32"
          },
          {
            "name": "shown",
            "docs": [
              "The player chose to show this hand (`show_hand`), rather than a showdown."
            ],
            "type": "bool"
          },
          {
            "name": "emote",
            "docs": [
              "Last table reaction sent by this seat."
            ],
            "type": "u8"
          },
          {
            "name": "emoteCount",
            "docs": [
              "Bumped on every reaction so clients can replay a repeated one."
            ],
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "seatStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "empty"
          },
          {
            "name": "active"
          },
          {
            "name": "folded"
          },
          {
            "name": "allIn"
          },
          {
            "name": "waiting"
          },
          {
            "name": "busted"
          }
        ]
      }
    },
    {
      "name": "table",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "tableId",
            "type": "u64"
          },
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "buyIn",
            "docs": [
              "Lamports each player pays into the vault."
            ],
            "type": "u64"
          },
          {
            "name": "startingStack",
            "type": "u64"
          },
          {
            "name": "smallBlind",
            "type": "u64"
          },
          {
            "name": "bigBlind",
            "type": "u64"
          },
          {
            "name": "blindIncreaseHands",
            "docs": [
              "Blinds double every N hands (0 = fixed blinds)."
            ],
            "type": "u16"
          },
          {
            "name": "turnTime",
            "docs": [
              "Seconds a player has to act."
            ],
            "type": "u16"
          },
          {
            "name": "rakeBps",
            "docs": [
              "Protocol fee taken from the prize pool, in basis points."
            ],
            "type": "u16"
          },
          {
            "name": "maxPlayers",
            "type": "u8"
          },
          {
            "name": "seated",
            "type": "u8"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "tableStatus"
              }
            }
          },
          {
            "name": "phase",
            "type": {
              "defined": {
                "name": "phase"
              }
            }
          },
          {
            "name": "handNumber",
            "type": "u32"
          },
          {
            "name": "dealer",
            "type": "u8"
          },
          {
            "name": "sbSeat",
            "type": "u8"
          },
          {
            "name": "bbSeat",
            "type": "u8"
          },
          {
            "name": "turn",
            "docs": [
              "Seat whose turn it is (NO_SEAT when nobody can act)."
            ],
            "type": "u8"
          },
          {
            "name": "currentBet",
            "docs": [
              "Highest street bet that must be matched."
            ],
            "type": "u64"
          },
          {
            "name": "minRaise",
            "docs": [
              "Minimum raise increment."
            ],
            "type": "u64"
          },
          {
            "name": "pot",
            "docs": [
              "Total chips in the middle, including the current street."
            ],
            "type": "u64"
          },
          {
            "name": "community",
            "type": {
              "array": [
                "u8",
                5
              ]
            }
          },
          {
            "name": "actionDeadline",
            "type": "i64"
          },
          {
            "name": "nextHandAt",
            "type": "i64"
          },
          {
            "name": "seq",
            "docs": [
              "Bumped on every state change so clients can order updates."
            ],
            "type": "u32"
          },
          {
            "name": "vrfNonce",
            "type": "u8"
          },
          {
            "name": "entropyStirs",
            "docs": [
              "How many player salts were stirred into the private entropy pool this",
              "hand (public count only; the pool itself never leaves the TEE)."
            ],
            "type": "u32"
          },
          {
            "name": "deckPermissionReady",
            "type": "bool"
          },
          {
            "name": "paid",
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "lastAction",
            "type": {
              "defined": {
                "name": "lastAction"
              }
            }
          },
          {
            "name": "seats",
            "type": {
              "array": [
                {
                  "defined": {
                    "name": "seat"
                  }
                },
                6
              ]
            }
          }
        ]
      }
    },
    {
      "name": "tableParams",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "buyIn",
            "type": "u64"
          },
          {
            "name": "startingStack",
            "type": "u64"
          },
          {
            "name": "smallBlind",
            "type": "u64"
          },
          {
            "name": "blindIncreaseHands",
            "type": "u16"
          },
          {
            "name": "turnTime",
            "type": "u16"
          },
          {
            "name": "maxPlayers",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "tableStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "lobby"
          },
          {
            "name": "playing"
          },
          {
            "name": "finished"
          },
          {
            "name": "settled"
          },
          {
            "name": "cancelled"
          }
        ]
      }
    },
    {
      "name": "ticket",
      "docs": [
        "One buy-in at a cash table, from deposit to cash-out. `buy_in` creates it on",
        "Solana with the chips paid into the vault; it is delegated with the",
        "player's hand, `take_seat` seats it, and `stand_up` sends it back to Solana",
        "with the chips the player leaves with, which `cash_out` pays and closes."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "tableId",
            "type": "u64"
          },
          {
            "name": "player",
            "type": "pubkey"
          },
          {
            "name": "sessionKey",
            "type": "pubkey"
          },
          {
            "name": "chipsIn",
            "docs": [
              "Chips bought."
            ],
            "type": "u64"
          },
          {
            "name": "chipValue",
            "docs": [
              "Lamports per chip, fixed at the buy-in."
            ],
            "type": "u64"
          },
          {
            "name": "chipsOut",
            "docs": [
              "Chips to pay out, final once `done`."
            ],
            "type": "u64"
          },
          {
            "name": "seated",
            "type": "bool"
          },
          {
            "name": "done",
            "docs": [
              "The player has left the table."
            ],
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    }
  ]
};
