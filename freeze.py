from flask_frozen import Freezer
from app import LEGACY_PAGES, RENAMED_PROJECTS, app
from data import portfolio_data

app.config['FREEZER_DESTINATION'] = 'build'
app.config['FREEZER_REMOVE_EXTRA_FILES'] = True
app.config['FREEZER_IGNORE_404_NOT_FOUND'] = False

freezer = Freezer(app)


@freezer.register_generator
def project_details():
    for project in portfolio_data['projects']:
        yield {'project_id': project['id']}
    for old_id in RENAMED_PROJECTS:
        yield {'project_id': old_id}


@freezer.register_generator
def legacy_page():
    for page in LEGACY_PAGES:
        yield {'page': page}


@freezer.register_generator
def extra_files():
    yield '/404.html'
    yield '/sitemap.xml'
    yield '/robots.txt'


if __name__ == '__main__':
    freezer.freeze()
    print("Static site generated in 'build/' folder.")
