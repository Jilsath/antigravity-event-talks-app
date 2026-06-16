import os
import re
import html
import time
from datetime import datetime
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Cache configuration
CACHE_DURATION = 300  # 5 minutes in seconds
cache_data = None
cache_timestamp = 0

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def clean_html(raw_html):
    """Remove HTML tags and normalize whitespace to get clean plain text."""
    if not raw_html:
        return ""
    # Unescape HTML entities
    text = html.unescape(raw_html)
    # Replace list items with bullet points
    text = re.sub(r'<li>', '• ', text)
    # Replace paragraph and header endings with spaces
    text = re.sub(r'</p>|</h3>|</li>|<br\s*/?>', ' ', text)
    # Strip all other HTML tags
    text = re.sub(r'<[^>]+>', '', text)
    # Normalize multiple spaces and newlines
    text = re.sub(r'\s+', ' ', text)
    return text.strip()

def generate_default_tweet(date, update_type, clean_text, link):
    """Composes a standard tweet draft conforming to the 280-character limit."""
    prefix = f"🚀 #BigQuery ({date}) [{update_type}]:\n"
    suffix = f"\n\nDetails: {link}"
    
    # Twitter counts any URL as 23 characters.
    # Total character limit: 280
    # Length calculation: len(prefix) + len(suffix_without_url) + 23
    prefix_len = len(prefix)
    suffix_fixed_len = len("\n\nDetails: ") + 23
    allowed_desc_len = 280 - prefix_len - suffix_fixed_len - 4 # safety margin
    
    desc = clean_text
    if len(desc) > allowed_desc_len:
        desc = desc[:allowed_desc_len - 3] + "..."
        
    return f"{prefix}{desc}{suffix}"

def fetch_and_parse_feed():
    """Fetches the Google BigQuery release notes XML feed and parses it."""
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    }
    
    req = urllib.request.Request(FEED_URL, headers=headers)
    
    with urllib.request.urlopen(req, timeout=15) as response:
        xml_data = response.read()
        
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = root.findall('atom:entry', ns)
    parsed_entries = []
    
    for entry_idx, entry in enumerate(entries):
        title = entry.find('atom:title', ns).text.strip() # The date (e.g., "June 15, 2026")
        updated_iso = entry.find('atom:updated', ns).text.strip()
        
        link_elem = entry.find('atom:link', ns)
        link = link_elem.attrib.get('href') if link_elem is not None else "https://docs.cloud.google.com/bigquery/docs/release-notes"
        
        content_elem = entry.find('atom:content', ns)
        content_html = content_elem.text if content_elem is not None else ""
        
        # Split HTML content by <h3> tags
        parts = re.split(r'<h3>(.*?)</h3>', content_html)
        items = []
        
        if len(parts) > 1:
            item_idx = 0
            for j in range(1, len(parts), 2):
                h3_text = parts[j].strip()
                html_body = parts[j+1].strip() if j+1 < len(parts) else ""
                
                clean_text = clean_html(html_body)
                default_tweet = generate_default_tweet(title, h3_text, clean_text, link)
                
                items.append({
                    "id": f"{entry_idx}_{item_idx}",
                    "type": h3_text,
                    "html": html_body,
                    "text": clean_text,
                    "default_tweet": default_tweet
                })
                item_idx += 1
        else:
            # Fallback if no <h3> tags found
            clean_text = clean_html(content_html)
            default_tweet = generate_default_tweet(title, "Update", clean_text, link)
            items.append({
                "id": f"{entry_idx}_0",
                "type": "Update",
                "html": content_html,
                "text": clean_text,
                "default_tweet": default_tweet
            })
            
        parsed_entries.append({
            "date": title,
            "date_iso": updated_iso,
            "link": link,
            "items": items
        })
        
    return parsed_entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    global cache_data, cache_timestamp
    
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    if force_refresh or not cache_data or (current_time - cache_timestamp > CACHE_DURATION):
        try:
            cache_data = fetch_and_parse_feed()
            cache_timestamp = current_time
            source = "live"
        except Exception as e:
            app.logger.error(f"Failed to fetch/parse feed: {e}")
            if cache_data:
                # Return expired cache in case of upstream failure
                return jsonify({
                    "status": "warning",
                    "message": f"Failed to fetch fresh data: {str(e)}. Displaying cached data.",
                    "source": "expired_cache",
                    "last_updated": datetime.fromtimestamp(cache_timestamp).isoformat(),
                    "entries": cache_data
                })
            return jsonify({
                "status": "error",
                "message": f"Failed to fetch release notes: {str(e)}"
            }), 500
    else:
        source = "cache"
        
    return jsonify({
        "status": "success",
        "source": source,
        "last_updated": datetime.fromtimestamp(cache_timestamp).isoformat(),
        "entries": cache_data
    })

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=True)
