import { RELATED_RECORD_EXAMPLES } from './related-record-examples.js';
import { RECORD_COMPARISON_EXAMPLES } from './record-comparison-examples.js';
import { COLLECTION_BUILDER_EXAMPLES } from './collection-builder-examples.js';
import { LIST_MATCHING_EXAMPLES } from './list-matching-examples.js';
/** Clearly fictional use-case configurations; no provider or durable data. */
export const RECORD_EXAMPLES = Object.freeze([
  {
    "id": "card",
    "title": "Card record (sample)",
    "record": {
      "asOf": "2026-11-27T12:00:00Z",
      "fields": [
        {
          "key": "set",
          "label": "Set",
          "type": "text"
        },
        {
          "key": "number",
          "label": "Number",
          "type": "text"
        },
        {
          "key": "condition",
          "label": "Condition",
          "type": "text"
        },
        {
          "key": "quantity",
          "label": "Quantity",
          "type": "number"
        }
      ],
      "values": {
        "set": "Fictional collection",
        "number": "042",
        "condition": "Near mint (seller stated)",
        "quantity": 0
      },
      "comparison": {
        "observed": {
          "label": "Seller price",
          "value": 24,
          "currency": "USD"
        },
        "reference": {
          "label": "Reference value",
          "value": 30,
          "currency": "USD"
        },
        "source": "Fictional reference sample",
        "asOf": "2026-11-26T12:00:00Z",
        "stale": false,
        "favorable": null
      },
      "history": {
        "label": "Dated sample history",
        "type": "currency",
        "rows": [
          {
            "date": "2026-11-01T12:00:00Z",
            "value": 30
          },
          {
            "date": "2026-11-03T12:00:00Z",
            "value": null
          },
          {
            "date": "2026-11-19T12:00:00Z",
            "value": 25
          },
          {
            "date": "2026-11-27T12:00:00Z",
            "value": 24
          }
        ],
        "currency": "USD"
      },
      "assessment": {
        "issuer": "Example issuer",
        "method": "Supplied sample assessment",
        "result": null,
        "reference": "SAMPLE-001",
        "date": null,
        "verified": null
      },
      "events": [
        {
          "label": "Example release",
          "start": "2026-12-01T18:00:00-05:00",
          "end": "2026-12-01T19:00:00-05:00",
          "timeZone": "America/New_York",
          "status": "scheduled"
        },
        {
          "label": "Earlier event",
          "start": "2026-11-01T12:00:00Z",
          "end": null,
          "timeZone": "UTC",
          "status": "cancelled"
        },
        {
          "label": "Unscheduled event",
          "start": null,
          "end": null,
          "timeZone": "UTC",
          "status": "unknown"
        }
      ],
      "variants": {
        "fields": [
          {
            "key": "description",
            "label": "Description",
            "type": "text"
          },
          {
            "key": "price",
            "label": "Sample price",
            "type": "currency",
            "currency": "USD"
          }
        ],
        "rows": [
          {
            "id": "sample-option-normal",
            "values": {
              "description": "Regular printing",
              "price": 24
            },
            "available": true
          },
          {
            "id": "sample-option-foil",
            "values": {
              "description": "Foil printing",
              "price": 32
            },
            "available": false
          },
          {
            "id": "sample-option-unknown",
            "values": {
              "description": "Alternative language",
              "price": null
            },
            "available": null
          }
        ]
      },
      "completion": {
        "label": "Sample set completion",
        "targets": [
          "sample-card-001",
          "sample-card-002",
          "sample-card-003",
          "sample-card-003"
        ],
        "present": [
          "sample-card-001",
          "sample-card-001",
          "sample-card-003",
          "sample-card-unrelated"
        ]
      }
    },
    "inspection": {
      "view": "compare",
      "images": [
        {
          "id": "card-1",
          "label": "Front diagram",
          "alt": "Fictional card front diagram",
          "url": "https://image-fixture.example.invalid/card-1.svg"
        },
        {
          "id": "card-2",
          "label": "Back diagram",
          "alt": "Fictional card back diagram",
          "url": "https://image-fixture.example.invalid/card-2.svg"
        }
      ]
    }
  },
  {
    "id": "jewelry",
    "title": "Jewelry record (sample)",
    "record": {
      "asOf": "2026-11-27T12:00:00Z",
      "fields": [
        {
          "key": "material",
          "label": "Material",
          "type": "text"
        },
        {
          "key": "locality",
          "label": "Locality",
          "type": "text"
        },
        {
          "key": "condition",
          "label": "Condition",
          "type": "text"
        },
        {
          "key": "mass",
          "label": "Mass",
          "type": "number"
        }
      ],
      "values": {
        "material": "Silver and stone",
        "locality": null,
        "condition": "Seller described",
        "mass": 12.4
      },
      "comparison": {
        "observed": {
          "label": "Asking price",
          "value": 80,
          "currency": "USD"
        },
        "reference": {
          "label": "Appraisal sample",
          "value": 100,
          "currency": "USD"
        },
        "source": "Fictional appraisal sample",
        "asOf": "2026-10-01T12:00:00Z",
        "stale": true,
        "favorable": null
      },
      "history": {
        "label": "Dated sample history",
        "type": "currency",
        "rows": [
          {
            "date": "2026-11-01T12:00:00Z",
            "value": 100
          },
          {
            "date": "2026-11-03T12:00:00Z",
            "value": null
          },
          {
            "date": "2026-11-19T12:00:00Z",
            "value": 81
          },
          {
            "date": "2026-11-27T12:00:00Z",
            "value": 80
          }
        ],
        "currency": "USD"
      },
      "assessment": {
        "issuer": "Example issuer",
        "method": "Supplied sample assessment",
        "result": null,
        "reference": "SAMPLE-001",
        "date": null,
        "verified": null
      },
      "events": [
        {
          "label": "Example showing",
          "start": "2026-12-01T18:00:00-05:00",
          "end": "2026-12-01T19:00:00-05:00",
          "timeZone": "America/New_York",
          "status": "scheduled"
        },
        {
          "label": "Earlier event",
          "start": "2026-11-01T12:00:00Z",
          "end": null,
          "timeZone": "UTC",
          "status": "cancelled"
        },
        {
          "label": "Unscheduled event",
          "start": null,
          "end": null,
          "timeZone": "UTC",
          "status": "unknown"
        }
      ],
      "completion": {
        "label": "Sample material requirements",
        "mode": "quantity",
        "targets": [
          {
            "id": "sample-stone",
            "quantity": 4
          },
          {
            "id": "sample-chain",
            "quantity": 1
          }
        ],
        "present": [
          {
            "id": "sample-stone",
            "quantity": 2
          },
          {
            "id": "sample-stone",
            "quantity": 1
          },
          {
            "id": "sample-chain",
            "quantity": 3
          },
          {
            "id": "sample-clasp",
            "quantity": 2
          }
        ]
      }
    },
    "inspection": {
      "view": "compare",
      "images": [
        {
          "id": "jewelry-1",
          "label": "Piece diagram",
          "alt": "Fictional jewelry piece diagram",
          "url": "https://image-fixture.example.invalid/jewelry-1.svg"
        },
        {
          "id": "jewelry-2",
          "label": "Hallmark diagram",
          "alt": "Fictional jewelry hallmark diagram",
          "url": "https://image-fixture.example.invalid/jewelry-2.svg"
        }
      ]
    }
  },
  {
    "id": "equipment",
    "title": "Equipment record (sample)",
    "record": {
      "asOf": "2026-11-27T12:00:00Z",
      "fields": [
        {
          "key": "material",
          "label": "Housing",
          "type": "text"
        },
        {
          "key": "model",
          "label": "Model",
          "type": "text"
        },
        {
          "key": "tested",
          "label": "Tested",
          "type": "boolean"
        },
        {
          "key": "spares",
          "label": "Spares",
          "type": "number"
        }
      ],
      "values": {
        "material": "Aluminum",
        "model": "Demonstration lamp",
        "tested": false,
        "spares": 0
      },
      "comparison": {
        "observed": {
          "label": "Measured power",
          "value": 12,
          "unit": "W"
        },
        "reference": {
          "label": "Rated power",
          "value": 15,
          "unit": "W"
        },
        "source": "Fictional measurement sample",
        "asOf": "2026-11-26T12:00:00Z",
        "stale": false,
        "favorable": null
      },
      "history": {
        "label": "Dated sample history",
        "type": "number",
        "rows": [
          {
            "date": "2026-11-01T12:00:00Z",
            "value": 15
          },
          {
            "date": "2026-11-03T12:00:00Z",
            "value": null
          },
          {
            "date": "2026-11-19T12:00:00Z",
            "value": 13
          },
          {
            "date": "2026-11-27T12:00:00Z",
            "value": 12
          }
        ],
        "unit": "W"
      },
      "assessment": {
        "issuer": "Example issuer",
        "method": "Supplied sample assessment",
        "result": null,
        "reference": "SAMPLE-001",
        "date": null,
        "verified": null
      },
      "events": [
        {
          "label": "Example inspection",
          "start": "2026-12-01T18:00:00-05:00",
          "end": "2026-12-01T19:00:00-05:00",
          "timeZone": "America/New_York",
          "status": "scheduled"
        },
        {
          "label": "Earlier event",
          "start": "2026-11-01T12:00:00Z",
          "end": null,
          "timeZone": "UTC",
          "status": "cancelled"
        },
        {
          "label": "Unscheduled event",
          "start": null,
          "end": null,
          "timeZone": "UTC",
          "status": "unknown"
        }
      ],
      "completion": {
        "label": "Sample parts requirements",
        "mode": "quantity",
        "targets": [],
        "present": [
          {
            "id": "sample-bulb",
            "quantity": 2
          }
        ]
      }
    },
    "inspection": {
      "view": "compare",
      "images": [
        {
          "id": "equipment-1",
          "label": "Front diagram",
          "alt": "Fictional equipment front diagram",
          "url": "https://image-fixture.example.invalid/equipment-1.svg"
        },
        {
          "id": "equipment-2",
          "label": "Specification diagram",
          "alt": "Fictional equipment specification diagram",
          "url": "https://image-fixture.example.invalid/equipment-2.svg"
        }
      ]
    }
  }
].map(example => ({...example, record:{...example.record, matching:LIST_MATCHING_EXAMPLES[example.id], builder:COLLECTION_BUILDER_EXAMPLES[example.id], recordComparison:RECORD_COMPARISON_EXAMPLES[example.id], related:RELATED_RECORD_EXAMPLES[example.id]}})));
