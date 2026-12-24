import logging
from datetime import datetime
from db import db_utils as db

logger = logging.getLogger(__name__)


def log_query(athlete_id, start_date, end_date):
    connection = db.get_db_connection()
    cursor = connection.cursor()

    try:
        now = datetime.now()
        start_datetime = datetime.fromtimestamp(int(start_date))
        end_datetime = datetime.fromtimestamp(int(end_date))

        cursor.execute("""
            INSERT INTO queries
            (athlete_id, querytime, startdate, enddate)
            VALUES (?, ?, ?, ?)
        """, [athlete_id, now, start_datetime, end_datetime])

        connection.commit()
        return True
    except Exception:
        logger.exception("Error logging query")
        connection.rollback()
        raise
    finally:
        cursor.close()
        connection.close()
